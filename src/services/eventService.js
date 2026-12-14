import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  limit,
} from 'firebase/firestore'
import { db } from './firebaseClient'
import { createAuditLog } from './auditService'
import { sanitizeText } from '../utils/crypto'
import { slugifyId } from '../utils/formatters'

export function subscribeEvents(callback, onError) {
  if (!db) return () => {}
  const q = query(collection(db, 'events'), orderBy('eventName', 'asc'))
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    onError
  )
}

export function subscribeSubEvents(callback, onError) {
  if (!db) return () => {}
  const q = query(collection(db, 'subEvents'), orderBy('subEventName', 'asc'))
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    onError
  )
}

export async function saveEvent(eventData, adminEmail, existingId = null) {
  if (!db) throw new Error('Firebase is not configured.')
  const isEdit = Boolean(existingId)
  const docId = existingId || `evt-${slugifyId(eventData.eventName)}-${Date.now().toString(36)}`
  const ref = doc(db, 'events', docId)

  const payload = {
    eventId: docId,
    eventName: sanitizeText(eventData.eventName),
    category: sanitizeText(eventData.category),
    venue: sanitizeText(eventData.venue),
    description: sanitizeText(eventData.description || ''),
    isActive: Boolean(eventData.isActive),
    updatedAt: serverTimestamp(),
  }

  if (!isEdit) {
    payload.createdAt = serverTimestamp()
    payload.isSampleData = false
    await setDoc(ref, payload)
  } else {
    await updateDoc(ref, payload)
  }

  await createAuditLog({
    action: isEdit ? 'UPDATE_EVENT' : 'CREATE_EVENT',
    recordId: docId,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
    newValues: payload,
  })
  return docId
}

export async function toggleEventActive(event, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const ref = doc(db, 'events', event.eventId || event.id)
  const nextActive = !event.isActive
  await updateDoc(ref, { isActive: nextActive, updatedAt: serverTimestamp() })
  await createAuditLog({
    action: nextActive ? 'ACTIVATE_EVENT' : 'DEACTIVATE_EVENT',
    recordId: event.eventId || event.id,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
    oldValues: { isActive: event.isActive },
    newValues: { isActive: nextActive },
  })
}

export async function deleteEventSafely(eventId, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const winnerCheck = await getDocs(
    query(collection(db, 'winners'), where('eventId', '==', eventId), limit(1))
  )
  if (!winnerCheck.empty) {
    throw new Error(
      'Cannot delete an event that has winner submissions. Deactivate the event instead.'
    )
  }
  const subSnap = await getDocs(
    query(collection(db, 'subEvents'), where('eventId', '==', eventId))
  )
  await Promise.all(subSnap.docs.map((d) => deleteDoc(d.ref)))
  await deleteDoc(doc(db, 'events', eventId))

  await createAuditLog({
    action: 'DELETE_EVENT',
    recordId: eventId,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
  })
}

export async function saveSubEvent(subData, adminEmail, existingId = null) {
  if (!db) throw new Error('Firebase is not configured.')
  const isEdit = Boolean(existingId)
  const docId = existingId || `sub-${slugifyId(subData.subEventName)}-${Date.now().toString(36)}`
  const ref = doc(db, 'subEvents', docId)

  const payload = {
    subEventId: docId,
    eventId: subData.eventId,
    subEventName: sanitizeText(subData.subEventName),
    venue: sanitizeText(subData.venue),
    prizeConfiguration: subData.prizeConfiguration,
    isTeamEvent: Boolean(subData.isTeamEvent),
    isActive: Boolean(subData.isActive),
    updatedAt: serverTimestamp(),
  }

  if (!isEdit) {
    payload.createdAt = serverTimestamp()
    payload.isSampleData = false
    await setDoc(ref, payload)
  } else {
    await updateDoc(ref, payload)
  }

  await createAuditLog({
    action: isEdit ? 'UPDATE_SUB_EVENT' : 'CREATE_SUB_EVENT',
    recordId: docId,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
    newValues: payload,
  })
  return docId
}

export async function deleteSubEventSafely(subEventId, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const winnerCheck = await getDocs(
    query(collection(db, 'winners'), where('subEventId', '==', subEventId), limit(1))
  )
  if (!winnerCheck.empty) {
    throw new Error(
      'Cannot delete a sub-event that already has winner entries. Deactivate it instead.'
    )
  }
  await deleteDoc(doc(db, 'subEvents', subEventId))
  await createAuditLog({
    action: 'DELETE_SUB_EVENT',
    recordId: subEventId,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
  })
}

