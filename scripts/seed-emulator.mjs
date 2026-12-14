/**
 * Local Firebase Emulator Seeder (runs ONLY against 127.0.0.1:9099 and 127.0.0.1:8080).
 * Creates an emulator Super Admin, loads the 9 official Inter-College Meet 2026 events,
 * and creates a ready-to-test coordinator access code (EV-MEET-2026).
 */
import crypto from 'node:crypto'
import { OFFICIAL_EVENTS_CATALOG } from '../src/utils/constants.js'

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || 'demo-eventsync'
const AUTH_HOST = 'http://127.0.0.1:9099'
const FIRESTORE_HOST = 'http://127.0.0.1:8080'

const ADMIN_EMAIL = 'admin@eventsync.local'
const ADMIN_PASSWORD = 'Admin@2026'
const COORD_ACCESS_CODE = 'EV-MEET-2026'

function sha256(code) {
  return crypto.createHash('sha256').update(code.trim().toUpperCase()).digest('hex')
}

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null }
  if (typeof val === 'boolean') return { booleanValue: val }
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val }
  }
  if (typeof val === 'string') return { stringValue: val }
  if (val instanceof Date) return { timestampValue: val.toISOString() }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } }
  }
  if (typeof val === 'object') {
    const fields = {}
    for (const [k, v] of Object.entries(val)) {
      fields[k] = toFirestoreValue(v)
    }
    return { mapValue: { fields } }
  }
  return { stringValue: String(val) }
}

function toFirestoreDoc(obj) {
  const fields = {}
  for (const [k, v] of Object.entries(obj)) {
    fields[k] = toFirestoreValue(v)
  }
  return { fields }
}

async function docExists(collectionPath, docId) {
  const url = `${FIRESTORE_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collectionPath}/${encodeURIComponent(docId)}`
  const res = await fetch(url, {
    headers: { Authorization: 'Bearer owner' },
  })
  return res.ok
}

async function patchDoc(collectionPath, docId, data) {
  const url = `${FIRESTORE_HOST}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collectionPath}/${encodeURIComponent(docId)}`
  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer owner',
    },
    body: JSON.stringify(toFirestoreDoc(data)),
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Failed to write ${collectionPath}/${docId}: ${res.status} ${text}`)
  }
}

async function ensureEmulatorAdmin() {
  // Try sign up first
  const signUpUrl = `${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key`
  let res = await fetch(signUpUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      returnSecureToken: true,
    }),
  })
  let data = await res.json()

  if (!res.ok && data?.error?.message === 'EMAIL_EXISTS') {
    const signInUrl = `${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-api-key`
    res = await fetch(signInUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        returnSecureToken: true,
      }),
    })
    data = await res.json()
  }

  if (!res.ok || !data.localId) {
    throw new Error(`Could not create/sign-in emulator admin: ${JSON.stringify(data)}`)
  }
  return data.localId
}

async function main() {
  // Check if emulator is running
  try {
    await fetch(`${FIRESTORE_HOST}/`)
  } catch {
    console.error('[seed-emulator] Firestore Emulator is not running on 127.0.0.1:8080.')
    process.exit(1)
  }

  const now = new Date()
  const adminUid = await ensureEmulatorAdmin()

  await patchDoc('admins', adminUid, {
    adminId: adminUid,
    email: ADMIN_EMAIL,
    role: 'SUPER_ADMIN',
    isActive: true,
    createdAt: now,
  })

  if (await docExists('settings', 'global')) {
    console.log('[seed-emulator] Existing emulator data detected; keeping current records.')
    console.log(` Admin Login   : ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`)
    console.log(` Coord Code    : ${COORD_ACCESS_CODE}`)
    return
  }

  await patchDoc('settings', 'global', {
    eventTitle: 'Inter-College Meet 2026',
    collegeName: 'Department of Computer Science and Applications, The Gandhigram Rural Institute',
    eventDate: '2026-12-18',
    logoUrl: '',
    eventStatus: 'LIVE',
    liveRotationSeconds: 12,
    showSampleBadge: true,
    updatedAt: now,
  })

  const allEventIds = []
  for (const evt of OFFICIAL_EVENTS_CATALOG) {
    allEventIds.push(evt.eventId)
    await patchDoc('events', evt.eventId, {
      eventId: evt.eventId,
      eventCode: evt.eventCode || '',
      eventName: evt.eventName,
      category: evt.category,
      venue: evt.venue,
      inchargeName: evt.inchargeName || '',
      inchargeContact: evt.inchargeContact || '',
      description: evt.description,
      isActive: evt.isActive,
      createdAt: now,
      updatedAt: now,
      isSampleData: false,
    })

    for (const sub of evt.subEvents) {
      await patchDoc('subEvents', sub.subEventId, {
        subEventId: sub.subEventId,
        eventId: evt.eventId,
        subEventName: sub.subEventName,
        venue: sub.venue,
        prizeConfiguration: sub.prizeConfiguration,
        isTeamEvent: sub.isTeamEvent,
        isActive: sub.isActive,
        createdAt: now,
        updatedAt: now,
        isSampleData: false,
      })
    }
  }

  // Seed default colleges & sample participants for lookup testing
  const colleges = ['ABC College', 'XYZ College', 'PQR College']
  for (const name of colleges) {
    const colId = `col-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    await patchDoc('colleges', colId, {
      collegeId: colId,
      collegeName: name,
      createdAt: now,
      updatedAt: now,
      isSampleData: true,
    })
  }

  const participants = [
    { registrationId: 'ICM26-001', participantName: 'Arun Kumar', collegeName: 'ABC College', collegeId: 'col-abc-college' },
    { registrationId: 'ICM26-002', participantName: 'Priya', collegeName: 'XYZ College', collegeId: 'col-xyz-college' },
    { registrationId: 'ICM26-003', participantName: 'Karthik', collegeName: 'PQR College', collegeId: 'col-pqr-college' },
  ]
  for (const p of participants) {
    await patchDoc('participants', p.registrationId, {
      ...p,
      participantId: p.registrationId,
      email: '',
      teamId: '',
      createdAt: now,
      updatedAt: now,
      isSampleData: true,
    })
    await patchDoc('participantDirectory', p.registrationId, {
      ...p,
      participantId: p.registrationId,
      teamId: '',
      updatedAt: now,
      isSampleData: true,
    })
  }

  // Seed default coordinator access code for all 9 events
  const coordHash = sha256(COORD_ACCESS_CODE)
  const coordId = 'coord_all_venues_local'
  await patchDoc('coordinators', coordId, {
    coordinatorId: coordId,
    label: 'Meet 2026 Venue Coordinator',
    assignedEventIds: allEventIds,
    assignedSubEventIds: [],
    accessCodeHash: coordHash,
    codeHint: 'EV-M••••26',
    isActive: true,
    createdAt: now,
    updatedAt: now,
    isSampleData: false,
  })
  await patchDoc('coordinatorAccessIndex', coordHash, {
    coordinatorId: coordId,
    label: 'Meet 2026 Venue Coordinator',
    assignedEventIds: allEventIds,
    assignedSubEventIds: [],
    isActive: true,
    updatedAt: now,
    isSampleData: false,
  })

  console.log('====================================================')
  console.log(' EventSync Local Firebase Emulator Seeded!')
  console.log(` Admin Login   : ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`)
  console.log(` Coord Code    : ${COORD_ACCESS_CODE}`)
  console.log(' Sample Reg IDs: ICM26-001, ICM26-002, ICM26-003')
  console.log('====================================================')
}

main().catch((err) => {
  console.error('[seed-emulator] Error:', err)
  process.exit(1)
})

