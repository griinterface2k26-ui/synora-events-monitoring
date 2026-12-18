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
import { formatDateTime, slugifyId } from '../utils/formatters'

export const EXCEL_TEMPLATE_COLUMNS = [
  { header: 'Timestamp', required: false, example: '12/18/2026 10:13:23', note: 'Optional' },
  { header: 'Full Name', required: true, example: 'Naveya B', note: 'Required' },
  { header: 'Programme', required: false, example: 'B.Sc. (CS / IT / AI / DS)', note: 'Optional' },
  { header: 'Email', required: false, example: 'student@gmail.com', note: 'Optional' },
  { header: 'Phone', required: false, example: '8248605367', note: 'Optional' },
  { header: 'College', required: true, example: 'M.V.Muthiah Government Arts College for Women', note: 'Required' },
  { header: 'Department', required: false, example: 'Computer Science', note: 'Optional' },
  { header: 'Year', required: false, example: 'Final Year', note: 'Optional' },
  { header: 'Payment Date', required: false, example: '2026-12-18', note: 'Optional (Excel date or YYYY-MM-DD)' },
  { header: 'Transaction ID', required: false, example: 'CICAgITo2tHLYQ', note: 'Optional' },
  { header: 'Event', required: false, example: 'Hardware (IoT) & Software-only Hackathon', note: 'Optional' },
  { header: 'Payment Proof', required: false, example: 'https://drive.google.com/...', note: 'Optional' },
  { header: 'Unique ID', required: false, example: 'SYN26-0001', note: 'Optional (auto-generated if blank)' },
]

function formatExcelDateValue(raw) {
  if (raw === null || raw === undefined || raw === '') return ''
  if (typeof raw === 'number' && raw > 20000) {
    const parsed = XLSX.SSF.parse_date_code(raw)
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const mm = String(parsed.m).padStart(2, '0')
      const dd = String(parsed.d).padStart(2, '0')
      return `${parsed.y}-${mm}-${dd}`
    }
  }
  return sanitizeText(String(raw))
}

export function generateSequentialUniqueId(existingSet = new Set(), startNumber = 1) {
  let num = Math.max(1, startNumber)
  while (num < 99999) {
    const candidate = `SYN26-${String(num).padStart(4, '0')}`
    if (!existingSet.has(candidate)) {
      existingSet.add(candidate)
      return candidate
    }
    num += 1
  }
  return `SYN26-${Date.now().toString(36).toUpperCase().slice(-5)}`
}

export function generateStudentUniqueId(existingSet = new Set()) {
  return generateSequentialUniqueId(existingSet, existingSet.size + 1)
}

export function subscribeRegistrationDb(callback, onError) {
  if (!db) return () => {}
  const q = query(collection(db, 'registrationDatabase'), orderBy('uniqueId', 'asc'))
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
    : rawId || generateStudentUniqueId(new Set(existingIds))

  const payload = {
    uniqueId,
    timestamp: sanitizeText(data.timestamp || (isEdit ? existingStudent.timestamp || '' : new Date().toLocaleString())),
    studentName: sanitizeText(data.studentName),
    programme: sanitizeText(data.programme || ''),
    email: sanitizeText(data.email || ''),
    phone: sanitizeText(data.phone || ''),
    collegeName: sanitizeText(data.collegeName),
    department: sanitizeText(data.department || ''),
    year: sanitizeText(data.year || ''),
    paymentDate: sanitizeText(data.paymentDate || ''),
    transactionId: sanitizeText(data.transactionId || ''),
    eventName: sanitizeText(data.eventName || ''),
    paymentProof: String(data.paymentProof || '').trim(),
    teamName: sanitizeText(data.teamName || ''),
    updatedAt: serverTimestamp(),
    ...(isEdit ? {} : { createdAt: serverTimestamp() }),
  }

  const batch = writeBatch(db)
  const collegeId = `col-${slugifyId(payload.collegeName)}`

  // 1. Master Registration Sheet
  batch.set(doc(db, 'registrationDatabase', uniqueId), payload, { merge: true })

  // 2. Coordinator Node Lookup
  batch.set(
    doc(db, 'registrationLookup', uniqueId),
    {
      uniqueId,
      studentName: payload.studentName,
      programme: payload.programme,
      collegeName: payload.collegeName,
      department: payload.department,
      year: payload.year,
      eventName: payload.eventName,
      teamName: payload.teamName,
      phone: payload.phone,
      transactionId: payload.transactionId,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )

  // 3. Colleges & Participants Sync (keeps Coordinator College dropdown & Participants tab updated)
  batch.set(
    doc(db, 'colleges', collegeId),
    {
      collegeId,
      collegeName: payload.collegeName,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )
  batch.set(
    doc(db, 'participants', uniqueId),
    {
      participantId: uniqueId,
      registrationId: uniqueId,
      participantName: payload.studentName,
      collegeId,
      collegeName: payload.collegeName,
      email: payload.email,
      teamId: payload.teamName,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )
  batch.set(
    doc(db, 'participantDirectory', uniqueId),
    {
      participantId: uniqueId,
      registrationId: uniqueId,
      participantName: payload.studentName,
      collegeId,
      collegeName: payload.collegeName,
      teamId: payload.teamName,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )

  // 4. Separate Updated / Activity Sheet
  if (isEdit) {
    const trackFields = [
      'studentName',
      'programme',
      'email',
      'phone',
      'collegeName',
      'department',
      'year',
      'paymentDate',
      'transactionId',
      'eventName',
      'paymentProof',
      'teamName',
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
        actionType: 'UPDATED',
        uniqueId,
        studentName: payload.studentName,
        collegeName: payload.collegeName,
        eventName: payload.eventName,
        changes,
        updatedBy: adminEmail || 'Admin',
        updatedAt: serverTimestamp(),
      })
    }
  } else {
    const updateRef = doc(collection(db, 'registrationUpdates'))
    batch.set(updateRef, {
      updateId: updateRef.id,
      actionType: 'ADDED',
      uniqueId,
      studentName: payload.studentName,
      collegeName: payload.collegeName,
      eventName: payload.eventName,
      changes: [
        {
          field: 'New Student Added',
          oldValue: '—',
          newValue: `${payload.studentName} (${payload.collegeName}${payload.eventName ? ` · ${payload.eventName}` : ''})`,
        },
      ],
      updatedBy: adminEmail || 'Admin',
      updatedAt: serverTimestamp(),
    })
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
        let seqCounter = usedIds.size + 1

        rawRows.forEach((row, index) => {
          const norm = {}
          Object.entries(row).forEach(([k, v]) => {
            norm[String(k).trim().toLowerCase().replace(/[^a-z0-9]/g, '')] = v ?? ''
          })

          const studentName = String(norm.fullname || norm.studentname || norm.name || norm.participantname || '').trim()
          const collegeName = String(norm.college || norm.collegename || norm.institution || '').trim()
          const rawUniqueId = String(norm.uniqueid || norm.registrationid || norm.regid || norm.id || '').trim()
          const timestamp = formatExcelDateValue(norm.timestamp)
          const programme = String(norm.programme || norm.program || '').trim()
          const department = String(norm.department || norm.dept || norm.course || '').trim()
          const year = String(norm.year || norm.yearofstudy || '').trim()
          const paymentDate = formatExcelDateValue(norm.paymentdate)
          const transactionId = String(norm.transactionid || norm.txnid || '').trim()
          const eventName = String(norm.event || norm.eventname || '').trim()
          const paymentProof = String(norm.paymentproof || '').trim()
          const teamName = String(norm.teamname || norm.team || '').trim()
          const phone = String(norm.phone || norm.mobile || norm.contact || '').trim()
          const email = String(norm.email || norm.mail || '').trim()

          if (!studentName || !collegeName) {
            invalidRows.push({ rowNumber: index + 2, reason: 'Missing Full Name or College' })
            return
          }

          let uniqueId = normalizeRegistrationId(rawUniqueId)
          if (!uniqueId || usedIds.has(uniqueId)) {
            uniqueId = generateSequentialUniqueId(usedIds, seqCounter)
            seqCounter += 1
          } else {
            usedIds.add(uniqueId)
          }

          validRows.push({
            uniqueId,
            timestamp,
            studentName: sanitizeText(studentName),
            programme: sanitizeText(programme),
            email: sanitizeText(email),
            phone: sanitizeText(phone),
            collegeName: sanitizeText(collegeName),
            department: sanitizeText(department),
            year: sanitizeText(year),
            paymentDate,
            transactionId: sanitizeText(transactionId),
            eventName: sanitizeText(eventName),
            paymentProof,
            teamName: sanitizeText(teamName),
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

export async function importRegistrationStudents(rows, adminEmail = 'Admin') {
  if (!db) throw new Error('Firebase is not configured.')
  const now = serverTimestamp()

  // Sync unique colleges first
  const uniqueColleges = new Map()
  rows.forEach((s) => {
    const colId = `col-${slugifyId(s.collegeName)}`
    if (!uniqueColleges.has(colId)) {
      uniqueColleges.set(colId, s.collegeName)
    }
  })
  const collegeEntries = Array.from(uniqueColleges.entries())
  for (let i = 0; i < collegeEntries.length; i += 400) {
    const cBatch = writeBatch(db)
    collegeEntries.slice(i, i + 400).forEach(([collegeId, collegeName]) => {
      cBatch.set(doc(db, 'colleges', collegeId), { collegeId, collegeName, updatedAt: now }, { merge: true })
    })
    await cBatch.commit()
  }

  // 4 writes per student (registrationDatabase, registrationLookup, participants, participantDirectory) -> chunk at 100 = 400 writes
  for (let i = 0; i < rows.length; i += 100) {
    const batch = writeBatch(db)
    const slice = rows.slice(i, i + 100)
    slice.forEach((student) => {
      const collegeId = `col-${slugifyId(student.collegeName)}`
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
          programme: student.programme || '',
          collegeName: student.collegeName,
          department: student.department || '',
          year: student.year || '',
          eventName: student.eventName || '',
          teamName: student.teamName || '',
          phone: student.phone || '',
          transactionId: student.transactionId || '',
          updatedAt: now,
        },
        { merge: true }
      )
      batch.set(
        doc(db, 'participants', student.uniqueId),
        {
          participantId: student.uniqueId,
          registrationId: student.uniqueId,
          participantName: student.studentName,
          collegeId,
          collegeName: student.collegeName,
          email: student.email || '',
          teamId: student.teamName || '',
          updatedAt: now,
        },
        { merge: true }
      )
      batch.set(
        doc(db, 'participantDirectory', student.uniqueId),
        {
          participantId: student.uniqueId,
          registrationId: student.uniqueId,
          participantName: student.studentName,
          collegeId,
          collegeName: student.collegeName,
          teamId: student.teamName || '',
          updatedAt: now,
        },
        { merge: true }
      )
    })
    await batch.commit()
  }

  // Record bulk import entry in Updated / Activity Sheet
  const logRef = doc(collection(db, 'registrationUpdates'))
  const logBatch = writeBatch(db)
  logBatch.set(logRef, {
    updateId: logRef.id,
    actionType: 'IMPORTED',
    uniqueId: 'BULK-IMPORT',
    studentName: `${rows.length} Students Imported`,
    collegeName: `${uniqueColleges.size} College(s)`,
    eventName: 'All Events',
    changes: [
      {
        field: 'Excel Sheet Import',
        oldValue: '—',
        newValue: `${rows.length} students synced to Master, Event-Wise, Colleges & Coordinator Lookup`,
      },
    ],
    updatedBy: adminEmail,
    updatedAt: now,
  })
  await logBatch.commit()

  return rows.length
}

export function downloadRegistrationExcelTemplate() {
  const sampleRow = [
    {
      Timestamp: '12/18/2026 10:13:23',
      'Full Name': 'Naveya B',
      Programme: 'B.Sc. (CS / IT / AI / DS)',
      Email: 'student@gmail.com',
      Phone: '8248605367',
      College: 'M.V.Muthiah Government Arts College for Women',
      Department: 'Computer Science',
      Year: 'Final Year',
      'Payment Date': '2026-12-18',
      'Transaction ID': 'CICAgITo2tHLYQ',
      Event: 'TECHFUSION',
      'Payment Proof': 'https://drive.google.com/...',
      'Unique ID': '',
    },
  ]
  const ws = XLSX.utils.json_to_sheet(sampleRow)
  ws['!cols'] = [
    { wch: 20 },
    { wch: 22 },
    { wch: 26 },
    { wch: 26 },
    { wch: 14 },
    { wch: 38 },
    { wch: 20 },
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
    { wch: 28 },
    { wch: 32 },
    { wch: 14 },
  ]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  XLSX.writeFile(wb, 'SYNORA_Registration_Template.xlsx')
}

function sanitizeSheetName(name, fallback = 'Sheet1') {
  return (name || fallback).replace(/[\\/?*[\]:]/g, '').slice(0, 31).trim() || fallback
}

function sanitizeFileName(name, fallback = 'Export') {
  return (name || fallback).replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, '_').slice(0, 64)
}

function mapStudentExportRow(s) {
  return {
    'Unique ID': s.uniqueId,
    Timestamp: s.timestamp || '',
    'Full Name': s.studentName,
    Programme: s.programme || '',
    Email: s.email || '',
    Phone: s.phone || '',
    College: s.collegeName,
    Department: s.department || '',
    Year: s.year || '',
    'Payment Date': s.paymentDate || '',
    'Transaction ID': s.transactionId || '',
    Event: s.eventName || '',
    'Payment Proof': s.paymentProof || '',
  }
}

export function exportRegistrationSheetToExcel(students, options = {}) {
  const {
    fileName = 'SYNORA_Registration_Database.xlsx',
    sheetName = 'Master Registrations',
  } = options
  const rows = students.map(mapStudentExportRow)
  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheetName, 'Registrations'))
  XLSX.writeFile(wb, fileName)
}

export function exportSingleEventSheet(eventName, eventStudents) {
  const safeFile = sanitizeFileName(eventName, 'Event')
  exportRegistrationSheetToExcel(eventStudents, {
    fileName: `SYNORA_${safeFile}.xlsx`,
    sheetName: eventName || 'Event',
  })
}

export function exportAllEventsSeparately(students) {
  const byEvent = new Map()
  students.forEach((s) => {
    const key = s.eventName || 'Unassigned Event'
    if (!byEvent.has(key)) byEvent.set(key, [])
    byEvent.get(key).push(s)
  })
  const entries = Array.from(byEvent.entries())
  entries.forEach(([eventName, eventStudents], idx) => {
    setTimeout(() => {
      exportSingleEventSheet(eventName, eventStudents)
    }, idx * 180)
  })
  return entries.length
}

export function exportUpdatedRecordsToExcel(updates) {
  const rows = updates.map((u, idx) => ({
    'S.No': idx + 1,
    'Unique ID': u.uniqueId,
    'Full Name': u.studentName,
    College: u.collegeName,
    Event: u.eventName || '',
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

export function exportAllSheetsWorkbook(students, updates) {
  const wb = XLSX.utils.book_new()

  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(students.map(mapStudentExportRow)),
    'Master Sheet'
  )

  const updateRows = updates.map((u, idx) => ({
    'S.No': idx + 1,
    Action: u.actionType || 'UPDATED',
    'Unique ID': u.uniqueId,
    'Full Name': u.studentName,
    College: u.collegeName,
    Event: u.eventName || '',
    Details: (u.changes || [])
      .map((c) => `${c.field}: ${c.oldValue} -> ${c.newValue}`)
      .join(' | '),
    'Updated By': u.updatedBy || '',
    'Updated At': formatDateTime(u.updatedAt),
  }))
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(updateRows), 'Updated Records')

  // Separate sheet per Event
  const byEvent = new Map()
  students.forEach((s) => {
    const key = s.eventName || 'Unassigned'
    if (!byEvent.has(key)) byEvent.set(key, [])
    byEvent.get(key).push(s)
  })

  const usedNames = new Set(['Master Sheet', 'Updated Records'])
  byEvent.forEach((list, eventName) => {
    let sheetName = eventName.replace(/[\\/?*[\]:]/g, '').slice(0, 28).trim() || 'Event'
    let counter = 2
    while (usedNames.has(sheetName)) {
      sheetName = `${sheetName.slice(0, 24)}_${counter}`
      counter += 1
    }
    usedNames.add(sheetName)
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(list.map(mapStudentExportRow)), sheetName)
  })

  XLSX.writeFile(wb, 'SYNORA_All_Registration_Sheets.xlsx')
}

export async function lookupStudentByUniqueId(rawId) {
  const cleanId = normalizeRegistrationId(rawId)
  if (!cleanId || !db) return null
  const snap = await getDoc(doc(db, 'registrationLookup', cleanId))
  if (snap.exists()) return snap.data()
  const legacySnap = await getDoc(doc(db, 'participantDirectory', cleanId))
  return legacySnap.exists() ? legacySnap.data() : null
}
