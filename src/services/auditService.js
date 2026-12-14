import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  limit,
  where,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import { db } from './firebaseClient'

export async function createAuditLog({
  action,
  recordId,
  performedBy,
  actorType = 'ADMIN',
  coordinatorId = null,
  oldValues = null,
  newValues = null,
  reason = '',
}) {
  if (!db) return null
  const logRef = doc(collection(db, 'auditLogs'))
  await setDoc(logRef, {
    logId: logRef.id,
    action,
    recordId,
    performedBy,
    actorType,
    ...(coordinatorId ? { coordinatorId } : {}),
    oldValues,
    newValues,
    reason,
    timestamp: serverTimestamp(),
  })
  return logRef.id
}

export function subscribeAuditLogs(callback, onError, maxItems = 200) {
  if (!db) return () => {}
  const q = query(
    collection(db, 'auditLogs'),
    orderBy('timestamp', 'desc'),
    limit(maxItems)
  )
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    onError
  )
}

export function subscribeRecordAuditLogs(recordId, callback, onError) {
  if (!db || !recordId) return () => {}
  const q = query(
    collection(db, 'auditLogs'),
    where('recordId', '==', recordId),
    orderBy('timestamp', 'desc')
  )
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    onError
  )
}

