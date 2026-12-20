import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { buildStyledSheet, XLSX } from '../utils/excelFormatter'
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

export function normalizePhone(raw) {
  const str = String(raw || '').trim()
  if (!str || /^n\/?a$/i.test(str)) return ''
  const digits = str.replace(/[\s\-()+]/g, '')
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2)
  }
  return digits
}

export function normalizeTransactionId(raw) {
  const str = String(raw || '').trim().toUpperCase()
  if (!str || str === 'NA' || str === 'N/A') return ''
  return str
}

const LOWERCASE_WORDS = new Set(['of', 'for', 'and', 'in', 'the', 'at', 'to', 'on', 'by'])
const NON_ACRONYM_UPPER = new Set([
  'OF',
  'FOR',
  'AND',
  'IN',
  'THE',
  'AT',
  'TO',
  'ON',
  'BY',
  'ARTS',
  'SCIENCE',
  'COLLEGE',
  'WOMEN',
  'MENS',
  'TECH',
])
const KNOWN_ACRONYMS = new Set([
  'NPR',
  'GTN',
  'RVS',
  'SSM',
  'PSG',
  'SRM',
  'VIT',
  'GRI',
  'IIT',
  'NIT',
  'SNS',
  'KSR',
  'MGR',
])
const TYPO_MAP = {
  ffor: 'for',
  muthaiah: 'Muthiah',
  thiagarajan: 'Thiagarajar',
  fathima: 'Fatima',
  "art's": 'Arts',
  goverment: 'Government',
  governament: 'Government',
  govenment: 'Government',
  govt: 'Government',
  colledge: 'College',
  collegeautonomous: 'College',
  collegenatham: 'College',
  institue: 'Institute',
  institude: 'Institute',
  univercity: 'University',
  enginnering: 'Engineering',
  enginering: 'Engineering',
  technolgy: 'Technology',
  techonology: 'Technology',
  womans: "Women's",
  womens: 'Women',
}

function levenshtein(a, b) {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  const dp = Array.from({ length: a.length + 1 }, (_, i) => i)
  for (let j = 1; j <= b.length; j += 1) {
    let prev = dp[0]
    dp[0] = j
    for (let i = 1; i <= a.length; i += 1) {
      const temp = dp[i]
      dp[i] =
        a[i - 1] === b[j - 1] ? prev : Math.min(prev, dp[i - 1], dp[i]) + 1
      prev = temp
    }
  }
  return dp[a.length]
}

const COLLEGE_PDF_ALIAS_LIST = [
  {
    official: 'Arulmigu Palaniandavar Arts College for Women',
    aliases: [
      'Arulmigu Palaniandavar Arts College for Women',
      'Arulmigu',
      'Arulmigu Palaniandavar',
      'APAC',
      'Palani Arts College',
    ],
  },
  {
    official: 'Bharathidasan University',
    aliases: ['Bharathidasan University', 'BDU', 'Bharathidasan', 'Bharathidasan Univ', 'Bharathidasan University Trichy'],
  },
  {
    official: 'Fatima College (Autonomous)',
    aliases: [
      'Fatima College (Autonomous)',
      'Fatima',
      'Fatima College',
      'Fatima College Madurai',
      'Fathima College',
      'Fatima Collegeautonomous',
    ],
  },
  {
    official: 'GTN Arts College',
    aliases: [
      'GTN Arts College',
      'GTN',
      'GTN Arts',
      'GTN College',
      'GTN Arts and Science',
      'GTN Arts & Science',
      'GTN Arts and Science College',
      'GTN Arts & Science College',
    ],
  },
  {
    official: 'M.V. Muthiah Government Arts College for Women',
    aliases: [
      'M.V. Muthiah Government Arts College for Women',
      'MVM',
      'MVM College',
      'MVMGACW',
      'MV Muthiah',
      'M.V. Muthiah',
      'MVM Govt Arts College',
    ],
  },
  {
    official: 'NPR Arts and Science College',
    aliases: [
      'NPR Arts and Science College',
      'NPR',
      'NPR College',
      'NPR Arts',
      'NPR Arts & Science',
      'NPR Arts & Science College',
      'NPR Arts Science College',
      'NPR Arts Science',
      'NPR Arts and Science Collegenatham',
    ],
  },
  {
    official: 'RVS College of Engineering',
    aliases: ['RVS College of Engineering', 'RVS', 'RVS Engineering', 'RVS College', 'RVS College of Engineering Dindigul'],
  },
  {
    official: 'SSM College of Arts and Science',
    aliases: [
      'SSM College of Arts and Science',
      'SSM',
      'SSM College',
      'SSM Arts',
      'SSM Arts and Science',
      'SSM Arts & Science',
      'SSM Arts & Science College',
      'SSM Arts and Science College',
      "SSM College OF Art's AND Science",
    ],
  },
  {
    official: 'The American College',
    aliases: ['The American College', 'American College', 'TAC', 'American'],
  },
  {
    official: 'Thiagarajar College',
    aliases: ['Thiagarajar College', 'Thiagarajar', 'TC Madurai', 'Thiagarajar College Madurai', 'Thiagarajan College'],
  },
  {
    official: 'Ultra College of Engineering and Technology',
    aliases: ['Ultra College of Engineering and Technology', 'Ultra', 'Ultra College', 'UCET'],
  },
  {
    official: 'Vivekananda College',
    aliases: ['Vivekananda College', 'Vivekananda', 'Vivek', 'Vivekananda College Tiruvedakam'],
  },
]

const COLLEGE_ALIAS_MAP = new Map()
COLLEGE_PDF_ALIAS_LIST.forEach(({ official, aliases }) => {
  aliases.forEach((alias) => {
    COLLEGE_ALIAS_MAP.set(alias.toLowerCase().replace(/[^a-z0-9]/g, ''), official)
  })
})

export function normalizeCollegeName(raw, knownColleges = []) {
  const rawStr = sanitizeText(String(raw || '')).trim()
  if (!rawStr) return ''
  if (/^n\/?a$/i.test(rawStr)) return 'NA'

  const rawKey = rawStr.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (COLLEGE_ALIAS_MAP.has(rawKey)) {
    return COLLEGE_ALIAS_MAP.get(rawKey)
  }

  // Pattern-based canonical matching for typos/suffixes of the COLLEGE.pdf official colleges
  if (rawKey.includes('muthiah') || rawKey.includes('muthaiah') || rawKey.includes('mvmgacw')) {
    return 'M.V. Muthiah Government Arts College for Women'
  }
  if (rawKey.includes('bharathidasan')) return 'Bharathidasan University'
  if (rawKey.includes('fatima') || rawKey.includes('fathima')) return 'Fatima College (Autonomous)'
  if (rawKey.includes('palaniandavar') || rawKey === 'apac') return 'Arulmigu Palaniandavar Arts College for Women'
  if (rawKey.startsWith('gtn')) return 'GTN Arts College'
  if (rawKey.startsWith('npr')) return 'NPR Arts and Science College'
  if (rawKey.startsWith('rvs')) return 'RVS College of Engineering'
  if (rawKey.startsWith('ssm')) return 'SSM College of Arts and Science'
  if (rawKey.includes('americancollege') || rawKey === 'tac') return 'The American College'
  if (rawKey.includes('thiagarajar') || rawKey.includes('thiagarajan') || rawKey === 'tcmadurai') {
    return 'Thiagarajar College'
  }
  if (rawKey.startsWith('ultra') || rawKey === 'ucet') return 'Ultra College of Engineering and Technology'
  if (rawKey.includes('vivekananda') || rawKey === 'vivek') return 'Vivekananda College'

  let cleaned = rawStr
    .replace(/\.([A-Za-z])/g, '. $1')
    .replace(/\((?:autonomous|auto)\)/gi, '')
    .replace(/\s*[-,]\s*(dindigul|madurai|chennai|trichy|tiruchirappalli|coimbatore|salem|erode|karur|natham|autonomous)\b.*$/i, '')
    .replace(/\b(college|university|engineering|women|science|arts|technology|institute)\s+(dindigul|madurai|chennai|trichy|tiruchirappalli|coimbatore|natham|autonomous)\b.*$/i, '$1')
    .replace(/\s+/g, ' ')
    .trim()

  const words = cleaned.split(' ').map((word, idx) => {
    const bare = word.toLowerCase().replace(/[^a-z']/g, '')
    if (TYPO_MAP[bare]) return TYPO_MAP[bare]
    if (KNOWN_ACRONYMS.has(word.toUpperCase())) return word.toUpperCase()
    if (/^[A-Za-z]\.$/.test(word)) return word.toUpperCase()
    if (/^[A-Z]{2,5}$/.test(word) && !NON_ACRONYM_UPPER.has(word)) return word
    const lower = word.toLowerCase().replace(/[^a-z0-9'.-]/g, '')
    if (idx > 0 && LOWERCASE_WORDS.has(lower)) return lower
    return lower.charAt(0).toUpperCase() + lower.slice(1)
  })
  cleaned = words.join(' ')

  const key = cleaned.toLowerCase().replace(/[^a-z0-9]/g, '')
  const exactMatch = knownColleges.find(
    (c) => String(c || '').toLowerCase().replace(/[^a-z0-9]/g, '') === key
  )
  if (exactMatch) return exactMatch

  if (key.length >= 12) {
    const fuzzyMatch = knownColleges.find((c) => {
      const cKey = String(c || '').toLowerCase().replace(/[^a-z0-9]/g, '')
      return cKey.length >= 12 && Math.abs(cKey.length - key.length) <= 2 && levenshtein(cKey, key) <= 2
    })
    if (fuzzyMatch) return fuzzyMatch
  }

  return cleaned
}

export function findDuplicateRegistration(
  { phone, transactionId },
  existingStudents = [],
  excludeUniqueId = null
) {
  const normPhone = normalizePhone(phone)
  const normTxn = normalizeTransactionId(transactionId)

  for (const s of existingStudents) {
    const sId = s.uniqueId || s.id
    if (excludeUniqueId && sId === excludeUniqueId) continue
    if (normPhone && normalizePhone(s.phone) === normPhone) {
      return {
        field: 'Mobile Number',
        value: phone,
        existing: s,
      }
    }
    if (normTxn && normalizeTransactionId(s.transactionId) === normTxn) {
      return {
        field: 'Transaction ID',
        value: transactionId,
        existing: s,
      }
    }
  }
  return null
}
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

export async function saveStudentRegistration(
  data,
  adminEmail,
  existingStudent = null,
  existingIds = new Set(),
  existingStudents = []
) {
  if (!db) throw new Error('Firebase is not configured.')

  const isEdit = Boolean(existingStudent)
  const rawId = normalizeRegistrationId(data.uniqueId || '')
  const uniqueId = isEdit
    ? existingStudent.uniqueId || existingStudent.id
    : rawId || generateStudentUniqueId(new Set(existingIds))

  // Enforce unique Mobile Number and Transaction ID
  const dup = findDuplicateRegistration(
    { phone: data.phone, transactionId: data.transactionId },
    existingStudents,
    isEdit ? uniqueId : null
  )
  if (dup) {
    throw new Error(
      `Duplicate ${dup.field}: "${dup.value}" is already registered under ${dup.existing.uniqueId} (${dup.existing.studentName}).`
    )
  }

  const knownColleges = existingStudents.map((s) => s.collegeName).filter(Boolean)
  const formattedCollege = normalizeCollegeName(data.collegeName, knownColleges)
  const formattedEvent =
    normalizeEventString(data.eventName || '') || sanitizeText(data.eventName || '')

  const payload = {
    uniqueId,
    timestamp: sanitizeText(data.timestamp || (isEdit ? existingStudent.timestamp || '' : new Date().toLocaleString())),
    studentName: sanitizeText(data.studentName),
    programme: sanitizeText(data.programme || ''),
    email: sanitizeText(data.email || ''),
    phone: sanitizeText(data.phone || ''),
    collegeName: formattedCollege,
    department: sanitizeText(data.department || ''),
    year: sanitizeText(data.year || ''),
    paymentDate: sanitizeText(data.paymentDate || ''),
    transactionId: sanitizeText(data.transactionId || ''),
    eventName: formattedEvent,
    paymentProof: String(data.paymentProof || '').trim(),
    teamName: sanitizeText(data.teamName || ''),
    certificateWritten:
      data.certificateWritten || (existingStudent?.certificateWritten === 'Yes' ? 'Yes' : 'No'),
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

  // 5. Sync matching Winner / Certificate / Live Display records if student already won an event
  if (isEdit) {
    try {
      const winnerSnap = await getDocs(
        query(collection(db, 'winners'), where('registrationId', '==', uniqueId))
      )
      winnerSnap.forEach((wDoc) => {
        const wData = wDoc.data()
        const winnerUpdates = {
          collegeName: payload.collegeName,
          updatedAt: serverTimestamp(),
        }
        if (
          !wData.teamName ||
          wData.participantName === existingStudent.studentName ||
          wData.participantName === existingStudent.teamName
        ) {
          winnerUpdates.participantName = payload.teamName || payload.studentName
        }
        if (payload.teamName) {
          winnerUpdates.teamName = payload.teamName
        }
        batch.set(doc(db, 'winners', wDoc.id), winnerUpdates, { merge: true })
      })
    } catch {
      // Non-fatal if winners query is empty or unavailable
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
  batch.delete(doc(db, 'participants', uniqueId))
  batch.delete(doc(db, 'participantDirectory', uniqueId))
  await batch.commit()
}

const HEADER_SCORE_KEYS = [
  'name',
  'student',
  'participant',
  'college',
  'institution',
  'phone',
  'mobile',
  'contact',
  'email',
  'mail',
  'event',
  'transaction',
  'txn',
  'utr',
  'department',
  'dept',
  'programme',
  'program',
  'year',
  'timestamp',
  'uniqueid',
  'regid',
]

function extractRowsFromSheet(sheet, sheetName = '') {
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' })
  if (!matrix.length) return []

  let headerRowIdx = 0
  let bestScore = -1
  const scanLimit = Math.min(matrix.length, 15)

  for (let r = 0; r < scanLimit; r += 1) {
    const row = matrix[r] || []
    let score = 0
    row.forEach((cell) => {
      const key = String(cell || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '')
      if (!key) return
      if (HEADER_SCORE_KEYS.some((kw) => key === kw || key.includes(kw))) {
        score += 1
      }
    })
    if (score > bestScore) {
      bestScore = score
      headerRowIdx = r
    }
  }

  if (bestScore < 1) headerRowIdx = 0
  const headers = (matrix[headerRowIdx] || []).map((h, i) =>
    String(h || '').trim() || `col_${i + 1}`
  )

  const rows = []
  for (let r = headerRowIdx + 1; r < matrix.length; r += 1) {
    const arr = matrix[r] || []
    const hasValue = arr.some((c) => String(c ?? '').trim() !== '')
    if (!hasValue) continue
    const obj = { __sheetName: sheetName, __rowNumber: r + 1 }
    headers.forEach((h, i) => {
      obj[h] = arr[i] ?? ''
    })
    rows.push(obj)
  }
  return rows
}

function pickField(norm, exactAliases, partialKeywords = []) {
  for (const alias of exactAliases) {
    if (norm[alias] !== undefined && String(norm[alias]).trim() !== '') {
      return norm[alias]
    }
  }
  if (partialKeywords.length > 0) {
    const entries = Object.entries(norm)
    for (const kw of partialKeywords) {
      const found = entries.find(
        ([k, v]) => !k.startsWith('__') && k.includes(kw) && String(v).trim() !== ''
      )
      if (found) return found[1]
    }
  }
  return ''
}

function detectCellByPattern(rowValues, regex) {
  for (const val of rowValues) {
    const s = String(val ?? '').trim()
    if (s && regex.test(s)) return s
  }
  return ''
}

export function parseRegistrationSheetRows(
  rawRows,
  existingStudents = [],
  existingIdsOverride = null,
  options = {}
) {
  const { allowSharedTxn = false } = options
  const usedIds = new Set(
    existingIdsOverride || existingStudents.map((s) => s.uniqueId || s.id).filter(Boolean)
  )
  const byId = new Map()
  const byPhone = new Map()
  const byTxn = new Map()

  existingStudents.forEach((s) => {
    const uid = s.uniqueId || s.id
    if (uid) byId.set(uid, s)
    const np = normalizePhone(s.phone)
    if (np) byPhone.set(np, s)
    const nt = normalizeTransactionId(s.transactionId)
    if (nt) byTxn.set(nt, s)
  })

  const seenUploadPhones = new Set()
  const seenUploadTxns = new Set()
  const knownColleges = existingStudents.map((s) => s.collegeName).filter(Boolean)

  const validRows = []
  const invalidRows = []
  let addedCount = 0
  let updatedCount = 0
  let unchangedCount = 0
  let seqCounter = usedIds.size + 1

  rawRows.forEach((row, index) => {
    const norm = {}
    const rowValues = []
    Object.entries(row).forEach(([k, v]) => {
      if (k.startsWith('__')) return
      rowValues.push(v)
      norm[String(k).trim().toLowerCase().replace(/[^a-z0-9]/g, '')] = v ?? ''
    })
    const rowNum = row.__rowNumber || index + 2
    const sheetName = String(row.__sheetName || '').trim()

    const studentName = String(
      pickField(
        norm,
        ['fullname', 'studentname', 'name', 'participantname', 'candidatename', 'candidate', 'applicantname', 'membername', 'leadername', 'teamleader'],
        ['studentname', 'participantname', 'fullname']
      )
    ).trim()

    const rawCollege = String(
      pickField(
        norm,
        [
          'collegeofficialauto',
          'collegeofficial',
          'college',
          'collegename',
          'collegeasentered',
          'nameofcollege',
          'nameofthecollege',
          'institution',
          'institutionname',
          'university',
          'campus',
          'organization',
          'org',
        ],
        ['college', 'institution']
      )
    ).trim()

    const rawUniqueId = String(
      pickField(norm, ['uniqueid', 'registrationid', 'regid', 'studentid', 'synoraid', 'id'])
    ).trim()
    const timestamp = formatExcelDateValue(pickField(norm, ['timestamp', 'submittedat', 'date']))
    const programme = String(
      pickField(norm, ['programme', 'program', 'degree', 'course', 'qualification'], ['program'])
    ).trim()
    const department = String(
      pickField(norm, ['department', 'dept', 'branch', 'stream', 'specialization', 'major'], ['depart', 'dept'])
    ).trim()
    const year = String(
      pickField(norm, ['year', 'yearofstudy', 'studyyear', 'semester', 'sem'])
    ).trim()
    const paymentDate = formatExcelDateValue(
      pickField(norm, ['paymentdate', 'dateofpayment', 'paiddate', 'txndate'], ['paymentdate'])
    )
    const transactionId = String(
      pickField(
        norm,
        ['transactionid', 'txnid', 'utr', 'utrno', 'utrnumber', 'referenceno', 'referencenumber', 'refno', 'paymentid', 'paymentref', 'upiid', 'upiref', 'gpayref'],
        ['transaction', 'txn', 'utr']
      )
    ).trim()

    let eventName = String(
      pickField(
        norm,
        [
          'eventsstandardised',
          'eventstandardised',
          'eventsstandardized',
          'eventstandardized',
          'event',
          'eventname',
          'events',
          'selectedevent',
          'competition',
          'participatingevent',
          'registeredevent',
          'eventsparticipated',
        ],
        ['event']
      )
    ).trim()
    if (!eventName && sheetName && !/^(sheet\d+|master|registrations|all|data|form responses)/i.test(sheetName)) {
      eventName = sheetName
    }

    let paymentProof = String(
      pickField(
        norm,
        ['paymentproof', 'proof', 'screenshot', 'receipt', 'paymentscreenshot', 'uploadpaymentproof', 'receipturl'],
        ['proof', 'receipt', 'screenshot']
      )
    ).trim()
    if (!paymentProof) {
      paymentProof = detectCellByPattern(rowValues, /^https?:\/\/\S+$/i)
    }

    const teamName = String(pickField(norm, ['teamname', 'team', 'groupname'])).trim()

    let phone = String(
      pickField(
        norm,
        ['phone', 'phonenumber', 'mobile', 'mobileno', 'mobilenumber', 'contact', 'contactno', 'contactnumber', 'whatsapp', 'whatsappno', 'whatsappnumber', 'tel', 'cell'],
        ['phone', 'mobile', 'whatsapp']
      )
    ).trim()
    if (!phone) {
      phone = detectCellByPattern(rowValues, /^(?:\+?91[\s-]?)?[6-9]\d{9}$/)
    }

    let email = String(
      pickField(norm, ['email', 'emailid', 'emailaddress', 'mail', 'gmail'], ['email', 'mail'])
    ).trim()
    if (!email) {
      email = detectCellByPattern(rowValues, /^[^\s@]+@[^\s@]+\.[^\s@]+$/)
    }

    const hasAnyMeaningfulData = Boolean(
      studentName || rawCollege || phone || email || transactionId || eventName
    )
    if (!hasAnyMeaningfulData) {
      return
    }

    const orNA = (v) => {
      const s = sanitizeText(String(v || ''))
      return s || 'NA'
    }

    const finalStudentName = orNA(studentName)
    const finalRawCollege = rawCollege || 'NA'

    const normPhone = normalizePhone(phone)
    const normTxn = normalizeTransactionId(transactionId)

    // Block duplicates within the same uploaded Excel/Sheet
    if (normPhone && seenUploadPhones.has(normPhone)) {
      invalidRows.push({
        rowNumber: rowNum,
        reason: `Duplicate Mobile Number in sheet (${phone})`,
        isDuplicate: true,
      })
      return
    }
    if (!allowSharedTxn && normTxn && seenUploadTxns.has(normTxn)) {
      invalidRows.push({
        rowNumber: rowNum,
        reason: `Duplicate Transaction ID in sheet (${transactionId})`,
        isDuplicate: true,
      })
      return
    }

    const collegeName = normalizeCollegeName(finalRawCollege, knownColleges) || 'NA'
    if (collegeName && collegeName !== 'NA' && !knownColleges.includes(collegeName)) {
      knownColleges.push(collegeName)
    }

    // Check if this row matches an existing student in the DB (to UPDATE instead of skipping)
    const candidateId = normalizeRegistrationId(rawUniqueId)
    const matchedExisting =
      (candidateId && byId.get(candidateId)) ||
      (normPhone && byPhone.get(normPhone)) ||
      (!allowSharedTxn && normTxn && byTxn.get(normTxn)) ||
      null

    if (matchedExisting) {
      const existingUid = matchedExisting.uniqueId || matchedExisting.id
      // Ensure updated phone/txn does not collide with a DIFFERENT existing student
      const phoneOwner = normPhone ? byPhone.get(normPhone) : null
      if (phoneOwner && (phoneOwner.uniqueId || phoneOwner.id) !== existingUid) {
        invalidRows.push({
          rowNumber: rowNum,
          reason: `Mobile Number (${phone}) belongs to another student (${phoneOwner.uniqueId})`,
          isDuplicate: true,
        })
        return
      }
      const txnOwner = !allowSharedTxn && normTxn ? byTxn.get(normTxn) : null
      if (txnOwner && (txnOwner.uniqueId || txnOwner.id) !== existingUid) {
        invalidRows.push({
          rowNumber: rowNum,
          reason: `Transaction ID (${transactionId}) belongs to another student (${txnOwner.uniqueId})`,
          isDuplicate: true,
        })
        return
      }

      const merged = {
        uniqueId: existingUid,
        timestamp: timestamp || matchedExisting.timestamp || 'NA',
        studentName: finalStudentName !== 'NA' ? finalStudentName : matchedExisting.studentName || 'NA',
        programme: programme ? sanitizeText(programme) : matchedExisting.programme || 'NA',
        email: email ? sanitizeText(email) : matchedExisting.email || 'NA',
        phone: phone ? sanitizeText(phone) : matchedExisting.phone || 'NA',
        collegeName: collegeName !== 'NA' ? collegeName : matchedExisting.collegeName || 'NA',
        department: department ? sanitizeText(department) : matchedExisting.department || 'NA',
        year: year ? sanitizeText(year) : matchedExisting.year || 'NA',
        paymentDate: paymentDate || matchedExisting.paymentDate || 'NA',
        transactionId: transactionId ? sanitizeText(transactionId) : matchedExisting.transactionId || 'NA',
        eventName: eventName ? sanitizeText(eventName) : matchedExisting.eventName || 'NA',
        paymentProof: paymentProof || matchedExisting.paymentProof || 'NA',
        teamName: sanitizeText(teamName) || matchedExisting.teamName || '',
      }

      const changes = []
      const trackedFields = [
        ['studentName', 'Student Name'],
        ['programme', 'Programme'],
        ['email', 'Email'],
        ['phone', 'Phone'],
        ['collegeName', 'College'],
        ['department', 'Department'],
        ['year', 'Year'],
        ['paymentDate', 'Payment Date'],
        ['transactionId', 'Transaction ID'],
        ['eventName', 'Event'],
        ['paymentProof', 'Payment Proof'],
        ['teamName', 'Team Name'],
      ]
      trackedFields.forEach(([key, label]) => {
        const oldVal = String(matchedExisting[key] || '')
        const newVal = String(merged[key] || '')
        if (oldVal !== newVal) {
          changes.push({ field: label, oldValue: oldVal || '—', newValue: newVal || '—' })
        }
      })

      if (normPhone) seenUploadPhones.add(normPhone)
      if (normTxn) seenUploadTxns.add(normTxn)

      if (changes.length > 0) {
        validRows.push({ ...merged, _action: 'UPDATE', _changes: changes })
        updatedCount += 1
      } else {
        unchangedCount += 1
      }
      return
    }

    let uniqueId = candidateId
    if (!uniqueId || usedIds.has(uniqueId)) {
      uniqueId = generateSequentialUniqueId(usedIds, seqCounter)
      seqCounter += 1
    } else {
      usedIds.add(uniqueId)
    }

    if (normPhone) seenUploadPhones.add(normPhone)
    if (normTxn) seenUploadTxns.add(normTxn)

    addedCount += 1
    validRows.push({
      uniqueId,
      timestamp: timestamp || 'NA',
      studentName: finalStudentName,
      programme: orNA(programme),
      email: orNA(email),
      phone: orNA(phone),
      collegeName,
      department: orNA(department),
      year: orNA(year),
      paymentDate: paymentDate || 'NA',
      transactionId: orNA(transactionId),
      eventName: normalizeEventString(eventName) || 'NA',
      paymentProof: paymentProof || 'NA',
      teamName: sanitizeText(teamName),
      _action: 'ADD',
    })
  })

  return { validRows, invalidRows, addedCount, updatedCount, unchangedCount }
}

export function parseRegistrationExcelFile(
  file,
  existingIds = new Set(),
  existingStudents = [],
  options = {}
) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const workbook = XLSX.read(new Uint8Array(e.target.result), { type: 'array' })
        if (!workbook.SheetNames.length) {
          reject(new Error('Excel file has no sheets.'))
          return
        }
        const cleanMasterSheet = workbook.SheetNames.find((name) =>
          /registrations?\s*\(clean\)/i.test(name)
        )
        const sheetsToScan = cleanMasterSheet
          ? [cleanMasterSheet]
          : workbook.SheetNames.filter(
              (name) =>
                !/^(college\s*master|college\s*summary|final\s*count|summary)$/i.test(name.trim())
            )
        const allRawRows = []
        let sheetsScanned = 0
        sheetsToScan.forEach((sheetName) => {
          sheetsScanned += 1
          const rows = extractRowsFromSheet(workbook.Sheets[sheetName], sheetName)
          allRawRows.push(...rows)
        })
        const result = parseRegistrationSheetRows(allRawRows, existingStudents, existingIds, options)
        resolve({ ...result, sheetsScanned })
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
    slice.forEach((rawStudent) => {
      const { _action, _changes, ...student } = rawStudent
      const collegeId = `col-${slugifyId(student.collegeName)}`
      batch.set(
        doc(db, 'registrationDatabase', student.uniqueId),
        {
          ...student,
          ...(_action === 'UPDATE' ? {} : { createdAt: now }),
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

  // Log individual updates + bulk import summary to Updated Records Sheet
  const updatedRows = rows.filter((r) => r._action === 'UPDATE')
  const addedRows = rows.filter((r) => r._action !== 'UPDATE')

  for (let i = 0; i < updatedRows.length; i += 400) {
    const uBatch = writeBatch(db)
    updatedRows.slice(i, i + 400).forEach((u) => {
      const logRef = doc(collection(db, 'registrationUpdates'))
      uBatch.set(logRef, {
        updateId: logRef.id,
        actionType: 'UPDATED',
        uniqueId: u.uniqueId,
        studentName: u.studentName,
        collegeName: u.collegeName,
        eventName: u.eventName || '',
        changes: u._changes || [],
        updatedBy: adminEmail,
        updatedAt: now,
      })
    })
    await uBatch.commit()
  }

  if (addedRows.length > 0) {
    const logRef = doc(collection(db, 'registrationUpdates'))
    const logBatch = writeBatch(db)
    logBatch.set(logRef, {
      updateId: logRef.id,
      actionType: 'IMPORTED',
      uniqueId: 'BULK-IMPORT',
      studentName: `${addedRows.length} Students Added`,
      collegeName: `${uniqueColleges.size} College(s)`,
      eventName: 'All Events',
      changes: [
        {
          field: 'Excel / Sheet Import',
          oldValue: '—',
          newValue: `${addedRows.length} new students synced to Master, Event-Wise, Colleges & Coordinator Lookup`,
        },
      ],
      updatedBy: adminEmail,
      updatedAt: now,
    })
    await logBatch.commit()
  }

  return rows.length
}

export async function updateCertificateWritingStatus(uniqueId, status, adminEmail = 'Admin') {
  if (!db) throw new Error('Firebase is not configured.')
  const value = status === 'Yes' ? 'Yes' : 'No'
  await setDoc(
    doc(db, 'registrationDatabase', uniqueId),
    {
      certificateWritten: value,
      certificateUpdatedBy: adminEmail || 'Admin',
      certificateUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )
  return value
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
  const ws = buildStyledSheet(sampleRow)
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

function mapStudentExportRow(s, idx) {
  return {
    'S.No': idx + 1,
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
    'Certificate Written': s.certificateWritten === 'Yes' ? 'Yes' : 'No',
  }
}

export function exportRegistrationSheetToExcel(students, options = {}) {
  const {
    fileName = 'SYNORA_Registration_Database.xlsx',
    sheetName = 'Master Registrations',
  } = options
  const rows = students.map(mapStudentExportRow)
  const ws = buildStyledSheet(rows)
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

export function normalizeSingleEventName(raw) {
  const s = sanitizeText(String(raw || '')).trim()
  if (!s) return ''
  if (/^n\/?a$/i.test(s)) return 'NA'
  const lower = s.toLowerCase()
  if (lower.includes('paper presentation') || lower.includes('techvista')) {
    return 'TechVista (Paper Presentation)'
  }
  if (lower.includes('prompt engineering') || lower.includes('promptx')) {
    return 'PromptX (Prompt Engineering)'
  }
  if (lower.includes('bugbuster') || lower.includes('bug buster') || lower.includes('debugging')) {
    return 'BugBusters (Debugging)'
  }
  if (lower.includes('brainbyte') || lower === 'quiz' || lower.includes('(quiz)')) {
    return 'BrainByte (Quiz)'
  }
  if (lower.includes('ideaspark') || lower.includes('my idea')) {
    return 'IdeaSpark (My Idea)'
  }
  if (lower.includes('techfusion') || lower.includes('hackathon')) {
    return 'TechFusion (Software + Hardware Hackathon)'
  }
  if (lower.includes('code & chaos') || lower.includes('technical and fun')) {
    return 'Code & Chaos (Technical and Fun)'
  }
  if (lower.includes('retech') || lower.includes('e-waste') || lower.includes('ewaste')) {
    return 'ReTech Revolution (E-Waste)'
  }
  if (lower.includes('talent fiesta') || lower.includes('as you like it')) {
    return 'Talent Fiesta (As You Like It)'
  }
  if (lower.includes('rj coder')) {
    return 'RJ Coder'
  }
  return s
}

export function splitStudentEvents(rawEventName) {
  const parts = String(rawEventName || '')
    .split(/[,;]/)
    .map((p) => normalizeSingleEventName(p))
    .filter(Boolean)
  return parts.length > 0 ? Array.from(new Set(parts)) : []
}

export function normalizeEventString(rawEventName) {
  const parts = splitStudentEvents(rawEventName)
  return parts.length > 0 ? parts.join(', ') : ''
}

export function groupStudentsBySingleEvent(students = []) {
  const byEvent = new Map()
  students.forEach((s) => {
    const events = splitStudentEvents(s.eventName)
    const keys = events.length > 0 ? events : ['Unassigned Event']
    keys.forEach((key) => {
      if (!byEvent.has(key)) byEvent.set(key, [])
      byEvent.get(key).push(s)
    })
  })
  return Array.from(byEvent.entries()).sort(([a], [b]) => a.localeCompare(b))
}

export function exportAllEventsSeparately(students) {
  const entries = groupStudentsBySingleEvent(students)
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
  const ws = buildStyledSheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Updated Records')
  XLSX.writeFile(wb, 'SYNORA_Updated_Registrations.xlsx')
}

export function exportAllSheetsWorkbook(students, updates) {
  const wb = XLSX.utils.book_new()

  XLSX.utils.book_append_sheet(
    wb,
    buildStyledSheet(students.map(mapStudentExportRow)),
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
  XLSX.utils.book_append_sheet(wb, buildStyledSheet(updateRows), 'Updated Records')

  // Separate sheet per single Event (splitting comma-separated multi-event entries)
  const byEventEntries = groupStudentsBySingleEvent(students)

  const usedNames = new Set(['Master Sheet', 'Updated Records'])
  byEventEntries.forEach(([eventName, list]) => {
    let sheetName = eventName.replace(/[\\/?*[\]:]/g, '').slice(0, 28).trim() || 'Event'
    let counter = 2
    while (usedNames.has(sheetName)) {
      sheetName = `${sheetName.slice(0, 24)}_${counter}`
      counter += 1
    }
    usedNames.add(sheetName)
    XLSX.utils.book_append_sheet(wb, buildStyledSheet(list.map(mapStudentExportRow)), sheetName)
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

export function buildGoogleSheetCsvUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim()
  if (!trimmed) return ''

  // Already a published CSV link
  if (trimmed.includes('/pub?') && trimmed.includes('output=csv')) return trimmed
  if (trimmed.includes('/pubhtml')) {
    return trimmed.replace('/pubhtml', '/pub?output=csv')
  }
  if (trimmed.includes('/pub')) {
    const sep = trimmed.includes('?') ? '&' : '?'
    return `${trimmed}${sep}output=csv`
  }

  // Standard Google Sheet URL: use gviz/tq?tqx=out:csv (supports browser CORS when shared)
  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
  if (idMatch) {
    const sheetId = idMatch[1]
    const gidMatch = trimmed.match(/[?&#]gid=(\d+)/)
    const gidParam = gidMatch ? `&gid=${gidMatch[1]}` : ''
    return `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv${gidParam}`
  }

  return trimmed
}

export const DEFAULT_CLOUD_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1etUH8Nx-TGdkXS7xZ7nijyHDjpxhcqc03XHgXnng9no/edit?usp=sharing'

export function subscribeCloudSheetConfig(callback, onError) {
  if (!db) return () => {}
  return onSnapshot(
    doc(db, 'settings', 'cloudSheetSync'),
    (snap) => {
      callback(
        snap.exists()
          ? snap.data()
          : {
              sheetUrl: DEFAULT_CLOUD_SHEET_URL,
              autoSync: true,
              intervalSeconds: 30,
            }
      )
    },
    onError
  )
}

export async function saveCloudSheetConfig(config) {
  if (!db) throw new Error('Firebase is not configured.')
  await setDoc(
    doc(db, 'settings', 'cloudSheetSync'),
    {
      ...config,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )
}

export async function syncFromCloudSheet(rawUrl, existingStudents = [], adminEmail = 'Admin') {
  const csvUrl = buildGoogleSheetCsvUrl(rawUrl)
  if (!csvUrl) throw new Error('Please enter a valid Google Sheet or CSV URL.')

  let res
  try {
    res = await fetch(csvUrl, { cache: 'no-store' })
  } catch {
    throw new Error(
      'Browser blocked access to the Google Sheet (CORS / Restricted). In Google Sheets, click Share → "Anyone with the link (Viewer)" OR File → Share → Publish to web → CSV and paste that link.'
    )
  }
  if (!res.ok) {
    throw new Error(
      `Google Sheet returned HTTP ${res.status} (${res.status === 401 || res.status === 403 ? 'Restricted' : 'Error'}). Open your Google Sheet → Share → change "Restricted" to "Anyone with the link (Viewer)" (or File → Share → Publish to web → CSV).`
    )
  }

  const csvText = await res.text()
  const lowerStart = csvText.trim().slice(0, 60).toLowerCase()
  if (lowerStart.startsWith('<!doctype') || lowerStart.startsWith('<html')) {
    throw new Error(
      'Google Sheet returned a login page instead of CSV. Please set Share → "Anyone with the link (Viewer)" or File → Share → Publish to web (CSV).'
    )
  }

  const workbook = XLSX.read(csvText, { type: 'string' })
  const firstSheet = workbook.SheetNames[0]
  if (!firstSheet) {
    return { importedCount: 0, skippedDuplicates: 0, invalidCount: 0, totalRows: 0 }
  }

  const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { defval: '' })
  const { validRows, invalidRows } = parseRegistrationSheetRows(rawRows, existingStudents)

  if (validRows.length > 0) {
    await importRegistrationStudents(validRows, `${adminEmail || 'Admin'} (Cloud Sheet Sync)`)
  }

  const skippedDuplicates = invalidRows.filter((r) => r.isDuplicate).length
  const invalidCount = invalidRows.length - skippedDuplicates

  await saveCloudSheetConfig({
    sheetUrl: rawUrl,
    lastSyncedAt: new Date().toISOString(),
    lastSyncedCount: validRows.length,
    lastSkippedDuplicates: skippedDuplicates,
    lastError: '',
  })

  return {
    importedCount: validRows.length,
    skippedDuplicates,
    invalidCount,
    totalRows: rawRows.length,
  }
}

export async function standardizeAllCollegeNames(students = [], adminEmail = 'Admin') {
  if (!db) throw new Error('Firebase is not configured.')
  const knownColleges = []
  const updatesNeeded = []

  students.forEach((s) => {
    const formattedCollege = normalizeCollegeName(s.collegeName, knownColleges) || 'NA'
    if (formattedCollege && formattedCollege !== 'NA' && !knownColleges.includes(formattedCollege)) {
      knownColleges.push(formattedCollege)
    }
    const formattedEvent = normalizeEventString(s.eventName) || 'NA'
    if (formattedCollege !== (s.collegeName || '') || formattedEvent !== (s.eventName || '')) {
      updatesNeeded.push({
        student: s,
        formattedCollege,
        formattedEvent,
      })
    }
  })

  const now = serverTimestamp()

  // Remove stale / duplicate college documents that don't match canonical college IDs
  const canonicalCollegeIds = new Set(
    knownColleges.map((name) => `col-${slugifyId(name)}`)
  )
  let deletedCollegesCount = 0
  try {
    const colSnap = await getDocs(collection(db, 'colleges'))
    const staleDocs = colSnap.docs.filter((d) => !canonicalCollegeIds.has(d.id))
    for (let i = 0; i < staleDocs.length; i += 400) {
      const cBatch = writeBatch(db)
      staleDocs.slice(i, i + 400).forEach((d) => cBatch.delete(doc(db, 'colleges', d.id)))
      await cBatch.commit()
    }
    deletedCollegesCount = staleDocs.length
  } catch {
    // Non-fatal
  }

  if (updatesNeeded.length === 0) return deletedCollegesCount

  // Batch 4 writes per updated student + 1 college write -> chunk at 80 = 400 writes
  for (let i = 0; i < updatesNeeded.length; i += 80) {
    const batch = writeBatch(db)
    updatesNeeded.slice(i, i + 80).forEach(({ student, formattedCollege, formattedEvent }) => {
      const uid = student.uniqueId || student.id
      const collegeId = `col-${slugifyId(formattedCollege)}`
      batch.set(
        doc(db, 'colleges', collegeId),
        { collegeId, collegeName: formattedCollege, updatedAt: now },
        { merge: true }
      )
      batch.set(
        doc(db, 'registrationDatabase', uid),
        { collegeName: formattedCollege, eventName: formattedEvent, updatedAt: now },
        { merge: true }
      )
      batch.set(
        doc(db, 'registrationLookup', uid),
        { collegeName: formattedCollege, eventName: formattedEvent, updatedAt: now },
        { merge: true }
      )
      batch.set(
        doc(db, 'participants', uid),
        { collegeId, collegeName: formattedCollege, updatedAt: now },
        { merge: true }
      )
      batch.set(
        doc(db, 'participantDirectory', uid),
        { collegeId, collegeName: formattedCollege, updatedAt: now },
        { merge: true }
      )
    })
    await batch.commit()
  }

  // Log standardization summary in Updated Records Sheet
  const logRef = doc(collection(db, 'registrationUpdates'))
  const logBatch = writeBatch(db)
  logBatch.set(logRef, {
    updateId: logRef.id,
    actionType: 'UPDATED',
    uniqueId: 'DATA-MERGE',
    studentName: `${updatesNeeded.length} Record(s) Merged`,
    collegeName: `${knownColleges.length} Canonical College(s)`,
    eventName: 'All Events',
    changes: [
      {
        field: 'College & Event Merge',
        oldValue: 'Duplicate / variant names',
        newValue: `${updatesNeeded.length} student record(s) merged into canonical College & Event names`,
      },
    ],
    updatedBy: adminEmail || 'Admin',
    updatedAt: now,
  })
  await logBatch.commit()

  return updatesNeeded.length
}
