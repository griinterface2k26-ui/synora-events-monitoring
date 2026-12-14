import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions, useCloudFunctions } from './firebaseClient'
import { normalizeRegistrationId, sanitizeText } from '../utils/crypto'
import { slugifyId } from '../utils/formatters'
import { createAuditLog } from './auditService'

export function subscribeColleges(callback, onError) {
  if (!db) return () => {}
  const q = query(collection(db, 'colleges'), orderBy('collegeName', 'asc'))
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    onError
  )
}

export function subscribeParticipants(callback, onError) {
  if (!db) return () => {}
  const q = query(collection(db, 'participants'), orderBy('participantName', 'asc'))
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    onError
  )
}

export async function saveCollege(collegeName, adminEmail, existingId = null) {
  if (!db) throw new Error('Firebase is not configured.')
  const cleanName = sanitizeText(collegeName)
  const docId = existingId || `col-${slugifyId(cleanName)}`
  await setDoc(
    doc(db, 'colleges', docId),
    {
      collegeId: docId,
      collegeName: cleanName,
      updatedAt: serverTimestamp(),
      ...(existingId ? {} : { createdAt: serverTimestamp(), isSampleData: false }),
    },
    { merge: true }
  )
  await createAuditLog({
    action: existingId ? 'UPDATE_COLLEGE' : 'CREATE_COLLEGE',
    recordId: docId,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
    newValues: { collegeName: cleanName },
  })
  return docId
}

export async function deleteCollege(collegeId, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  await deleteDoc(doc(db, 'colleges', collegeId))
  await createAuditLog({
    action: 'DELETE_COLLEGE',
    recordId: collegeId,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
  })
}

export async function saveParticipant(data, adminEmail, existingId = null) {
  if (!db) throw new Error('Firebase is not configured.')
  const regId = normalizeRegistrationId(data.registrationId)
  const cleanName = sanitizeText(data.participantName)
  const cleanCollege = sanitizeText(data.collegeName)
  const collegeId = `col-${slugifyId(cleanCollege)}`
  const docId = existingId || regId

  const batch = writeBatch(db)
  const participantRef = doc(db, 'participants', docId)
  const directoryRef = doc(db, 'participantDirectory', regId)
  const collegeRef = doc(db, 'colleges', collegeId)

  batch.set(
    collegeRef,
    {
      collegeId,
      collegeName: cleanCollege,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )

  batch.set(
    participantRef,
    {
      participantId: docId,
      registrationId: regId,
      participantName: cleanName,
      collegeId,
      collegeName: cleanCollege,
      email: sanitizeText(data.email || ''),
      teamId: sanitizeText(data.teamId || ''),
      updatedAt: serverTimestamp(),
      ...(existingId ? {} : { createdAt: serverTimestamp(), isSampleData: false }),
    },
    { merge: true }
  )

  // Publicly-safe lookup index without PII (email omitted)
  batch.set(
    directoryRef,
    {
      participantId: docId,
      registrationId: regId,
      participantName: cleanName,
      collegeId,
      collegeName: cleanCollege,
      teamId: sanitizeText(data.teamId || ''),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  )

  await batch.commit()

  await createAuditLog({
    action: existingId ? 'UPDATE_PARTICIPANT' : 'CREATE_PARTICIPANT',
    recordId: docId,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
    newValues: { registrationId: regId, participantName: cleanName, collegeName: cleanCollege },
  })
  return docId
}

export async function deleteParticipant(participantId, registrationId, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const batch = writeBatch(db)
  batch.delete(doc(db, 'participants', participantId))
  if (registrationId) {
    batch.delete(doc(db, 'participantDirectory', normalizeRegistrationId(registrationId)))
  }
  await batch.commit()
  await createAuditLog({
    action: 'DELETE_PARTICIPANT',
    recordId: participantId,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
  })
}

/**
 * Looks up participant non-PII details by Registration ID.
 * Uses Cloud Function if enabled, otherwise reads sanitized `participantDirectory/{regId}`.
 */
export async function lookupParticipantByRegistrationId(rawRegId) {
  const regId = normalizeRegistrationId(rawRegId)
  if (!regId || regId.length < 3 || !db) return null

  if (useCloudFunctions && functions) {
    const fn = httpsCallable(functions, 'lookupParticipantByRegId')
    const res = await fn({ registrationId: regId })
    return res.data?.found ? res.data.participant : null
  }

  const snap = await getDoc(doc(db, 'participantDirectory', regId))
  if (!snap.exists()) return null
  return snap.data()
}

