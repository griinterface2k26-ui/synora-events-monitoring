import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from './firebaseClient'
import { DEFAULT_SETTINGS } from '../utils/constants'
import { createAuditLog } from './auditService'

const SETTINGS_DOC = 'global'

export function subscribeSettings(callback, onError) {
  if (!db) {
    callback(DEFAULT_SETTINGS)
    return () => {}
  }
  const ref = doc(db, 'settings', SETTINGS_DOC)
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        callback({ ...DEFAULT_SETTINGS, ...snap.data() })
      } else {
        callback(DEFAULT_SETTINGS)
      }
    },
    onError
  )
}

export async function updateSettings(values, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const ref = doc(db, 'settings', SETTINGS_DOC)
  await setDoc(
    ref,
    {
      ...values,
      updatedAt: serverTimestamp(),
      updatedBy: adminEmail || 'Admin',
    },
    { merge: true }
  )
  await createAuditLog({
    action: 'UPDATE_SETTINGS',
    recordId: SETTINGS_DOC,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
    newValues: values,
  })
}

