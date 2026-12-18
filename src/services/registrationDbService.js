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
  batch.set(doc(db, 'registrationDatabase', uniqueId), payload, { merge: true })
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

export async function importRegistrationStudents(rows) {
  if (!db) throw new Error('Firebase is not configured.')
  const now = serverTimestamp()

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
    })
    await batch.commit()
  }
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

export function exportRegistrationSheetToExcel(students) {
  const rows = students.map((s) => ({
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

export async function lookupStudentByUniqueId(rawId) {
  const cleanId = normalizeRegistrationId(rawId)
  if (!cleanId || !db) return null
  const snap = await getDoc(doc(db, 'registrationLookup', cleanId))
  if (snap.exists()) return snap.data()
  const legacySnap = await getDoc(doc(db, 'participantDirectory', cleanId))
  return legacySnap.exists() ? legacySnap.data() : null
}
