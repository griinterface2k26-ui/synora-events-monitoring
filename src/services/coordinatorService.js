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
import { signInAnonymously, signInWithCustomToken } from 'firebase/auth'
import { httpsCallable } from 'firebase/functions'
import { auth, db, functions, useCloudFunctions } from './firebaseClient'
import { generateAccessCode, hashAccessCode, sanitizeText } from '../utils/crypto'
import { createAuditLog } from './auditService'

export function subscribeCoordinators(callback, onError) {
  if (!db) return () => {}
  const q = query(collection(db, 'coordinators'), orderBy('label', 'asc'))
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    onError
  )
}

/**
 * Creates or updates a coordinator record. Plaintext access code is hashed with SHA-256
 * and NEVER written to Firestore. Returns { coordinatorId, plainAccessCode }.
 */
export async function saveCoordinator(data, adminEmail, existingCoordinator = null) {
  if (!db) throw new Error('Firebase is not configured.')

  const isEdit = Boolean(existingCoordinator)
  const coordId = existingCoordinator?.coordinatorId || existingCoordinator?.id || `coord_${crypto.randomUUID().slice(0, 12)}`
  const plainCode = sanitizeText(data.accessCode || '')
  let accessCodeHash = existingCoordinator?.accessCodeHash || ''
  let codeHint = existingCoordinator?.codeHint || ''
  let generatedCode = null

  if (!isEdit && !plainCode) {
    generatedCode = generateAccessCode('EV')
  }
  const codeToHash = plainCode || generatedCode

  if (codeToHash) {
    accessCodeHash = await hashAccessCode(codeToHash)
    const upper = codeToHash.toUpperCase()
    codeHint = `${upper.slice(0, 4)}••••${upper.slice(-2)}`
  }

  const batch = writeBatch(db)
  const coordRef = doc(db, 'coordinators', coordId)

  const coordPayload = {
    coordinatorId: coordId,
    label: sanitizeText(data.label),
    assignedEventIds: data.assignedEventIds || [],
    assignedSubEventIds: data.assignedSubEventIds || [],
    accessCodeHash,
    codeHint,
    isActive: Boolean(data.isActive),
    updatedAt: serverTimestamp(),
    ...(isEdit ? {} : { createdAt: serverTimestamp(), isSampleData: false }),
  }

  batch.set(coordRef, coordPayload, { merge: true })

  // Remove old index hash if rotating access code
  if (isEdit && codeToHash && existingCoordinator.accessCodeHash && existingCoordinator.accessCodeHash !== accessCodeHash) {
    batch.delete(doc(db, 'coordinatorAccessIndex', existingCoordinator.accessCodeHash))
  }

  // Exact-hash lookup index (get-only in rules, never listable)
  batch.set(doc(db, 'coordinatorAccessIndex', accessCodeHash), {
    coordinatorId: coordId,
    label: coordPayload.label,
    assignedEventIds: coordPayload.assignedEventIds,
    assignedSubEventIds: coordPayload.assignedSubEventIds,
    isActive: coordPayload.isActive,
    updatedAt: serverTimestamp(),
  })

  await batch.commit()

  await createAuditLog({
    action: isEdit ? 'UPDATE_COORDINATOR' : 'CREATE_COORDINATOR',
    recordId: coordId,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
    newValues: {
      label: coordPayload.label,
      assignedEventIds: coordPayload.assignedEventIds,
      isActive: coordPayload.isActive,
      codeRotated: Boolean(codeToHash),
    },
  })

  return {
    coordinatorId: coordId,
    plainAccessCode: codeToHash || null,
  }
}

export async function toggleCoordinatorActive(coord, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const coordId = coord.coordinatorId || coord.id
  const nextActive = !coord.isActive
  const batch = writeBatch(db)

  batch.update(doc(db, 'coordinators', coordId), {
    isActive: nextActive,
    updatedAt: serverTimestamp(),
  })
  if (coord.accessCodeHash) {
    batch.set(
      doc(db, 'coordinatorAccessIndex', coord.accessCodeHash),
      { isActive: nextActive, updatedAt: serverTimestamp() },
      { merge: true }
    )
  }
  await batch.commit()

  await createAuditLog({
    action: nextActive ? 'ACTIVATE_COORDINATOR' : 'DEACTIVATE_COORDINATOR',
    recordId: coordId,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
    oldValues: { isActive: coord.isActive },
    newValues: { isActive: nextActive },
  })
}

export async function deleteCoordinator(coord, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const coordId = coord.coordinatorId || coord.id
  const batch = writeBatch(db)
  batch.delete(doc(db, 'coordinators', coordId))
  if (coord.accessCodeHash) {
    batch.delete(doc(db, 'coordinatorAccessIndex', coord.accessCodeHash))
  }
  await batch.commit()

  await createAuditLog({
    action: 'DELETE_COORDINATOR',
    recordId: coordId,
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
  })
}

/**
 * Verifies a coordinator's event-specific access code securely.
 */
export async function verifyCoordinatorAccessCode(rawCode) {
  if (!db || !auth) throw new Error('Firebase is not configured.')
  const trimmed = sanitizeText(rawCode)
  if (trimmed.length < 4) {
    throw new Error('Please enter a valid coordinator access code.')
  }

  if (useCloudFunctions && functions) {
    const fn = httpsCallable(functions, 'verifyCoordinatorAccessCode')
    const res = await fn({ accessCode: trimmed })
    const { customToken, coordinator } = res.data
    await signInWithCustomToken(auth, customToken)
    return coordinator
  }

  if (!auth.currentUser) {
    await signInAnonymously(auth)
  }

  const hash = await hashAccessCode(trimmed)
  const indexSnap = await getDoc(doc(db, 'coordinatorAccessIndex', hash))

  if (!indexSnap.exists()) {
    throw new Error('Invalid coordinator access code. Please check with the Admin Desk.')
  }

  const data = indexSnap.data()
  if (!data.isActive) {
    throw new Error('This access code has been deactivated by the Admin.')
  }

  return {
    coordinatorId: data.coordinatorId,
    label: data.label,
    assignedEventIds: data.assignedEventIds || [],
    assignedSubEventIds: data.assignedSubEventIds || [],
    accessCodeHash: hash,
  }
}
