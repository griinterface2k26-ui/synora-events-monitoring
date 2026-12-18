import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'
import * as XLSX from 'xlsx'
import { db } from './firebaseClient'
import { normalizeRegistrationId, sanitizeText } from '../utils/crypto'
import { formatDateTime } from '../utils/formatters'

export const EXCEL_TEMPLATE_COLUMNS = [
  { header: 'Unique ID', required: false, example: 'SYN26-0001', note: 'Optional (auto-generated if left blank)' },
  { header: 'Student Name', required: true, example: 'Arun Kumar', note: 'Required' },
  { header: 'College Name', required: true, example: 'The Gandhigram Rural Institute', note: 'Required' },
  { header: 'Department', required: false, example: 'MCA', note: 'Optional' },
  { header: 'Event Name', required: false, example: 'TECHFUSION', note: 'Optional' },
  { header: 'Team Name', required: false, example: 'CodeWarriors', note: 'Optional' },
  { header: 'Year', required: false, example: 'II Year', note: 'Optional' },
  { header: 'Phone', required: false, example: '9876543210', note: 'Optional' },
  { header: 'Email', required: false, example: 'arun@college.edu', note: 'Optional' },
]

export function generateStudentUniqueId(existingSet = new Set()) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  for (let attempt = 0; attempt < 25; attempt++) {
    const bytes = new Uint8Array(4)
    crypto.getRandomValues(bytes)
    const suffix = Array.from(bytes)
      .map((b) => alphabet[b % alphabet.length])
      .join('')
    const candidate = `SYN26-${suffix}`
    if (!existingSet.has(candidate)) {
      existingSet.add(candidate)
      return candidate
    }
  }
  const fallback = `SYN26-${Date.now().toString(36).toUpperCase().slice(-5)}`
  existingSet.add(fallback)
  return fallback
}

export function subscribeRegistrationDb(callback, onError) {
  if (!db) return () => {}
  const q = query(collection(db, 'registrationDatabase'), orderBy('studentName', 'asc'))
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    onError
  )
}

export function subscribeRegistrationUpdates(callback, onError) {
  if (!db) return () => {}
  const q = query(collection(db, 'registrationUpdates'), orderBy('updatedAt', 'desc'))
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    onError
  )
}

export async function saveStudentRegistration(data, adminEmail, existingStudent = null, existingIds = new Set()) {
  if (!db) throw new Error('Firebase is not configured.')

  const isEdit = Boolean(existingStudent)
  const rawId = normalizeRegistrationId(data.uniqueId || '')
  const uniqueId = isEdit
    ? existingStudent.uniqueId || existingStudent.id
    : rawId || generateStudentUniqueId(existingIds)

  const payload = {
    uniqueId,
    studentName: sanitizeText(data.studentName),
    collegeName: sanitizeText(data.collegeName),
    department: sanitizeText(data.department || ''),
    eventName: sanitizeText(data.eventName || ''),
    teamName: sanitizeText(data.teamName || ''),
    year: sanitizeText(data.year || ''),
    phone: sanitizeText(data.phone || ''),
    email: sanitizeText(data.email || ''),
    updatedAt: serverTimestamp(),
    ...(isEdit ? {} : { createdAt: serverTimestamp() }),
  }

  const batch = writeBatch(db)
  batch.set(doc(db, 'registrationDatabase', uniqueId), payload, { merge: true })
  batch.set(
    doc(db, 'registrationLookup', uniqueId),
    {
      uniqueId,
      studentName: payload.studentName,
      collegeName: payload.collegeName,
      department: payload.department,
      eventName: payload.eventName,
      teamName: payload.teamName,
      year: payload.year,
      phone: payload.phone,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )

  if (isEdit) {
    const trackFields = [
      'studentName',
      'collegeName',
      'department',
      'eventName',
      'teamName',
      'year',
      'phone',
      'email',
    ]
    const changes = []
    trackFields.forEach((key) => {
      const oldVal = String(existingStudent[key] || '')
      const newVal = String(payload[key] || '')
      if (oldVal !== newVal) {
        changes.push({ field: key, oldValue: oldVal || '—', newValue: newVal || '—' })
      }
    })

    if (changes.length > 0) {
      const updateRef = doc(collection(db, 'registrationUpdates'))
      batch.set(updateRef, {
        updateId: updateRef.id,
        uniqueId,
        studentName: payload.studentName,
        collegeName: payload.collegeName,
        eventName: payload.eventName,
        changes,
        updatedBy: adminEmail || 'Admin',
        updatedAt: serverTimestamp(),
      })
    }
  }

  await batch.commit()
  return uniqueId
}

export async function deleteStudentRegistration(uniqueId) {
  if (!db) throw new Error('Firebase is not configured.')
  const batch = writeBatch(db)
  batch.delete(doc(db, 'registrationDatabase', uniqueId))
  batch.delete(doc(db, 'registrationLookup', uniqueId))
  await batch.commit()
}

export function parseRegistrationExcelFile(file, existingIds = new Set()) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const workbook = XLSX.read(new Uint8Array(e.target.result), { type: 'array' })
        const firstSheet = workbook.SheetNames[0]
        if (!firstSheet) {
          reject(new Error('Excel file has no sheets.'))
          return
        }
        const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { defval: '' })
        const usedIds = new Set(existingIds)
        const validRows = []
        const invalidRows = []

        rawRows.forEach((row, index) => {
          // Case-insensitive flexible header mapping
          const norm = {}
          Object.entries(row).forEach(([k, v]) => {
            norm[String(k).trim().toLowerCase().replace(/[^a-z0-9]/g, '')] = String(v ?? '').trim()
          })

          const studentName = norm.studentname || norm.name || norm.participantname || ''
          const collegeName = norm.collegename || norm.college || norm.institution || ''
          const rawUniqueId = norm.uniqueid || norm.registrationid || norm.regid || norm.id || ''
          const department = norm.department || norm.dept || norm.course || ''
          const eventName = norm.eventname || norm.event || ''
          const teamName = norm.teamname || norm.team || ''
          const year = norm.year || norm.yearofstudy || ''
          const phone = norm.phone || norm.mobile || norm.contact || ''
          const email = norm.email || norm.mail || ''

          if (!studentName || !collegeName) {
            invalidRows.push({ rowNumber: index + 2, reason: 'Missing Student Name or College Name' })
            return
          }

          let uniqueId = normalizeRegistrationId(rawUniqueId)
          if (!uniqueId || usedIds.has(uniqueId)) {
            uniqueId = generateStudentUniqueId(usedIds)
          } else {
            usedIds.add(uniqueId)
          }

          validRows.push({
            uniqueId,
            studentName: sanitizeText(studentName),
            collegeName: sanitizeText(collegeName),
            department: sanitizeText(department),
            eventName: sanitizeText(eventName),
            teamName: sanitizeText(teamName),
            year: sanitizeText(year),
            phone: sanitizeText(phone),
            email: sanitizeText(email),
          })
        })

        resolve({ validRows, invalidRows })
      } catch (err) {
        reject(err)
      }
    }
    reader.onerror = () => reject(new Error('Failed to read Excel file.'))
    reader.readAsArrayBuffer(file)
  })
}

export async function importRegistrationStudents(rows) {
  if (!db) throw new Error('Firebase is not configured.')
  const now = serverTimestamp()

  // 2 writes per student (registrationDatabase + registrationLookup), chunk at 200 students = 400 writes
  for (let i = 0; i < rows.length; i += 200) {
    const batch = writeBatch(db)
    const slice = rows.slice(i, i + 200)
    slice.forEach((student) => {
      batch.set(
        doc(db, 'registrationDatabase', student.uniqueId),
        {
          ...student,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true }
      )
      batch.set(
        doc(db, 'registrationLookup', student.uniqueId),
        {
          uniqueId: student.uniqueId,
          studentName: student.studentName,
          collegeName: student.collegeName,
          department: student.department,
          eventName: student.eventName,
          teamName: student.teamName,
          year: student.year,
          phone: student.phone,
          updatedAt: now,
        },
        { merge: true }
      )
    })
    await batch.commit()
  }
  return rows.length
}

export function downloadRegistrationExcelTemplate() {
  const sampleRow = [
    {
      'Unique ID': 'SYN26-0001',
      'Student Name': 'Arun Kumar',
      'College Name': 'The Gandhigram Rural Institute',
      Department: 'MCA',
      'Event Name': 'TECHFUSION',
      'Team Name': 'CodeWarriors',
      Year: 'II Year',
      Phone: '9876543210',
      Email: 'arun@college.edu',
    },
    {
      'Unique ID': '',
      'Student Name': 'Priya S',
      'College Name': 'ABC College',
      Department: 'B.Sc. CS',
      'Event Name': 'PROMPTX',
      'Team Name': '',
      Year: 'III Year',
      Phone: '9876501234',
      Email: 'priya@college.edu',
    },
  ]
  const ws = XLSX.utils.json_to_sheet(sampleRow)
  ws['!cols'] = [
    { wch: 15 },
    { wch: 22 },
    { wch: 34 },
    { wch: 16 },
    { wch: 22 },
    { wch: 18 },
    { wch: 12 },
    { wch: 15 },
    { wch: 24 },
  ]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Registration Template')
  XLSX.writeFile(wb, 'SYNORA_Registration_Template.xlsx')
}

export function exportRegistrationSheetToExcel(students) {
  const rows = students.map((s, idx) => ({
    'S.No': idx + 1,
    'Unique ID': s.uniqueId,
    'Student Name': s.studentName,
    'College Name': s.collegeName,
    Department: s.department || '',
    'Event Name': s.eventName || '',
    'Team Name': s.teamName || '',
    Year: s.year || '',
    Phone: s.phone || '',
    Email: s.email || '',
  }))
  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Master Registrations')
  XLSX.writeFile(wb, 'SYNORA_Registration_Database.xlsx')
}

export function exportUpdatedRecordsToExcel(updates) {
  const rows = updates.map((u, idx) => ({
    'S.No': idx + 1,
    'Unique ID': u.uniqueId,
    'Student Name': u.studentName,
    'College Name': u.collegeName,
    'Event Name': u.eventName || '',
    'Updated Fields': (u.changes || [])
      .map((c) => `${c.field}: ${c.oldValue} -> ${c.newValue}`)
      .join(' | '),
    'Updated By': u.updatedBy || '',
    'Updated At': formatDateTime(u.updatedAt),
  }))
  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Updated Records')
  XLSX.writeFile(wb, 'SYNORA_Updated_Registrations.xlsx')
}

/**
 * Fetches full student details from registrationLookup by Unique ID for Coordinator Entry.
 */
export async function lookupStudentByUniqueId(rawId) {
  const cleanId = normalizeRegistrationId(rawId)
  if (!cleanId || !db) return null
  const snap = await getDoc(doc(db, 'registrationLookup', cleanId))
  if (snap.exists()) return snap.data()
  // Fallback to legacy participantDirectory if present
  const legacySnap = await getDoc(doc(db, 'participantDirectory', cleanId))
  return legacySnap.exists() ? legacySnap.data() : null
}
