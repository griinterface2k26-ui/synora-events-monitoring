import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { auth, db, functions, useCloudFunctions } from './firebaseClient'
import {
  buildParticipantLockId,
  buildWinnerSlotId,
  normalizeRegistrationId,
  sanitizeText,
} from '../utils/crypto'
import { WINNER_STATUS } from '../utils/constants'

export function subscribePublishedWinners(callback, onError) {
  if (!db) return () => {}
  const q = query(
    collection(db, 'winners'),
    where('isPublished', '==', true),
    where('status', '==', WINNER_STATUS.PUBLISHED),
    orderBy('publishedAt', 'desc')
  )
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
      callback(rows, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      })
    },
    onError
  )
}

export function subscribeAllWinners(callback, onError) {
  if (!db) return () => {}
  const q = query(collection(db, 'winners'), orderBy('submittedAt', 'desc'))
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const rows = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
      callback(rows, {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      })
    },
    onError
  )
}

export function subscribeCoordinatorWinners(coordinatorId, callback, onError) {
  if (!db || !coordinatorId) return () => {}
  const q = query(
    collection(db, 'winners'),
    where('coordinatorId', '==', coordinatorId),
    orderBy('submittedAt', 'desc')
  )
  return onSnapshot(
    q,
    (snapshot) => {
      callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })))
    },
    onError
  )
}

function cleanTeamMembers(members = []) {
  return (members || [])
    .filter((m) => m && sanitizeText(m.name).length > 0)
    .map((m) => ({
      name: sanitizeText(m.name),
      registrationId: normalizeRegistrationId(m.registrationId || ''),
    }))
}

/**
 * Atomic winner submission with duplicate prize-slot and duplicate participant checks.
 */
export async function submitWinnerEntry(formValues, { coordinatorSession, event, subEvent = null }) {
  if (!db) throw new Error('Firebase is not configured.')

  const eventId = event.eventId || event.id
  const effectiveSubEventId = subEvent?.subEventId || subEvent?.id || formValues.subEventId || eventId
  const effectiveSubEventName = subEvent?.subEventName || ''

  if (useCloudFunctions && functions) {
    const fn = httpsCallable(functions, 'submitWinnerEntry')
    const res = await fn({
      ...formValues,
      subEventId: effectiveSubEventId,
      coordinatorId: coordinatorSession.coordinatorId,
      teamMembers: cleanTeamMembers(formValues.teamMembers),
    })
    return res.data
  }

  const cleanRegId = normalizeRegistrationId(formValues.registrationId)
  const cleanName = sanitizeText(formValues.participantName)
  const cleanCollege = sanitizeText(formValues.collegeName)
  const cleanCoordinatorName = sanitizeText(formValues.coordinatorName)
  const cleanTeamName = sanitizeText(formValues.teamName || '')
  const cleanRemarks = sanitizeText(formValues.remarks || '')
  const members = cleanTeamMembers(formValues.teamMembers)

  const slotRef = doc(
    db,
    'winnerSlots',
    buildWinnerSlotId(eventId, effectiveSubEventId, formValues.prizePosition)
  )
  const lockRef = cleanRegId
    ? doc(
        db,
        'winnerParticipantLocks',
        buildParticipantLockId(eventId, effectiveSubEventId, cleanRegId)
      )
    : null
  const winnerRef = doc(collection(db, 'winners'))
  const auditRef = doc(collection(db, 'auditLogs'))

  await runTransaction(db, async (tx) => {
    const [slotSnap, lockSnap] = await Promise.all([
      tx.get(slotRef),
      lockRef ? tx.get(lockRef) : Promise.resolve(null),
    ])

    if (slotSnap.exists() && slotSnap.data().status !== WINNER_STATUS.REJECTED) {
      throw new Error(
        `${formValues.prizePosition} for "${event.eventName}" has already been submitted.`
      )
    }

    if (lockSnap && lockSnap.exists() && lockSnap.data().status !== WINNER_STATUS.REJECTED) {
      throw new Error(
        `Registration ID "${cleanRegId}" already has an active winner entry in "${event.eventName}".`
      )
    }

    const now = serverTimestamp()
    const winnerDoc = {
      winnerId: winnerRef.id,
      eventId,
      eventName: event.eventName,
      category: event.category || '',
      subEventId: effectiveSubEventId,
      subEventName: effectiveSubEventName,
      venue: subEvent?.venue || event.venue || '',
      participantId: formValues.participantId || cleanRegId || winnerRef.id,
      participantName: cleanName,
      registrationId: cleanRegId,
      collegeName: cleanCollege,
      prizePosition: formValues.prizePosition,
      teamName: cleanTeamName,
      teamMembers: members,
      coordinatorId: coordinatorSession.coordinatorId,
      coordinatorName: cleanCoordinatorName,
      submittedByUid: auth?.currentUser?.uid || null,
      remarks: cleanRemarks,
      status: WINNER_STATUS.PENDING,
      isPublished: false,
      rejectionReason: '',
      submittedAt: now,
      verifiedAt: null,
      publishedAt: null,
      updatedAt: now,
      isSampleData: false,
    }

    tx.set(winnerRef, winnerDoc)
    tx.set(slotRef, {
      winnerId: winnerRef.id,
      coordinatorId: coordinatorSession.coordinatorId,
      status: WINNER_STATUS.PENDING,
      updatedAt: now,
    })
    if (lockRef) {
      tx.set(lockRef, {
        winnerId: winnerRef.id,
        coordinatorId: coordinatorSession.coordinatorId,
        status: WINNER_STATUS.PENDING,
        updatedAt: now,
      })
    }
    tx.set(auditRef, {
      logId: auditRef.id,
      action: 'SUBMIT_WINNER',
      actorType: 'COORDINATOR',
      coordinatorId: coordinatorSession.coordinatorId,
      recordId: winnerRef.id,
      performedBy: cleanCoordinatorName,
      oldValues: null,
      newValues: {
        eventName: winnerDoc.eventName,
        subEventName: winnerDoc.subEventName,
        participantName: winnerDoc.participantName,
        registrationId: winnerDoc.registrationId,
        collegeName: winnerDoc.collegeName,
        prizePosition: winnerDoc.prizePosition,
        status: WINNER_STATUS.PENDING,
      },
      timestamp: now,
    })
  })

  return { winnerId: winnerRef.id, status: WINNER_STATUS.PENDING }
}

/**
 * Allows a coordinator to edit their own PENDING winner record safely.
 */
export async function updatePendingWinnerEntry(existingWinner, formValues, coordinatorSession) {
  if (!db) throw new Error('Firebase is not configured.')
  if (existingWinner.status !== WINNER_STATUS.PENDING || existingWinner.isPublished) {
    throw new Error('Only pending, unpublished entries can be edited by coordinators.')
  }

  const winnerId = existingWinner.winnerId || existingWinner.id
  const winnerRef = doc(db, 'winners', winnerId)
  const auditRef = doc(collection(db, 'auditLogs'))

  const oldRegId = normalizeRegistrationId(existingWinner.registrationId || '')
  const newRegId = normalizeRegistrationId(formValues.registrationId || '')
  const newPrize = formValues.prizePosition
  const oldSlotId = buildWinnerSlotId(
    existingWinner.eventId,
    existingWinner.subEventId,
    existingWinner.prizePosition
  )
  const newSlotId = buildWinnerSlotId(
    existingWinner.eventId,
    existingWinner.subEventId,
    newPrize
  )
  const oldLockId = oldRegId
    ? buildParticipantLockId(existingWinner.eventId, existingWinner.subEventId, oldRegId)
    : null
  const newLockId = newRegId
    ? buildParticipantLockId(existingWinner.eventId, existingWinner.subEventId, newRegId)
    : null

  await runTransaction(db, async (tx) => {
    const freshSnap = await tx.get(winnerRef)
    if (!freshSnap.exists()) throw new Error('Winner entry no longer exists.')
    const fresh = freshSnap.data()
    if (fresh.status !== WINNER_STATUS.PENDING || fresh.isPublished) {
      throw new Error('This entry has already been reviewed by an Admin and cannot be edited.')
    }

    if (oldSlotId !== newSlotId) {
      const newSlotSnap = await tx.get(doc(db, 'winnerSlots', newSlotId))
      if (newSlotSnap.exists() && newSlotSnap.data().status !== WINNER_STATUS.REJECTED) {
        throw new Error(`${newPrize} has already been claimed in this sub-event.`)
      }
      tx.delete(doc(db, 'winnerSlots', oldSlotId))
      tx.set(doc(db, 'winnerSlots', newSlotId), {
        winnerId,
        coordinatorId: coordinatorSession.coordinatorId,
        status: WINNER_STATUS.PENDING,
        updatedAt: serverTimestamp(),
      })
    }

    if (oldLockId !== newLockId) {
      if (newLockId) {
        const newLockSnap = await tx.get(doc(db, 'winnerParticipantLocks', newLockId))
        if (newLockSnap.exists() && newLockSnap.data().status !== WINNER_STATUS.REJECTED) {
          throw new Error(`Registration ID "${newRegId}" is already entered for this event.`)
        }
        tx.set(doc(db, 'winnerParticipantLocks', newLockId), {
          winnerId,
          coordinatorId: coordinatorSession.coordinatorId,
          status: WINNER_STATUS.PENDING,
          updatedAt: serverTimestamp(),
        })
      }
      if (oldLockId) {
        tx.delete(doc(db, 'winnerParticipantLocks', oldLockId))
      }
    }

    const updatedFields = {
      participantName: sanitizeText(formValues.participantName),
      registrationId: newRegId,
      collegeName: sanitizeText(formValues.collegeName),
      prizePosition: newPrize,
      teamName: sanitizeText(formValues.teamName || ''),
      teamMembers: cleanTeamMembers(formValues.teamMembers),
      remarks: sanitizeText(formValues.remarks || ''),
      updatedAt: serverTimestamp(),
    }

    tx.update(winnerRef, updatedFields)
    tx.set(auditRef, {
      logId: auditRef.id,
      action: 'EDIT_PENDING_WINNER',
      actorType: 'COORDINATOR',
      coordinatorId: coordinatorSession.coordinatorId,
      recordId: winnerId,
      performedBy: existingWinner.coordinatorName || coordinatorSession.label,
      oldValues: {
        participantName: fresh.participantName,
        registrationId: fresh.registrationId,
        collegeName: fresh.collegeName,
        prizePosition: fresh.prizePosition,
      },
      newValues: {
        participantName: updatedFields.participantName,
        registrationId: updatedFields.registrationId,
        collegeName: updatedFields.collegeName,
        prizePosition: updatedFields.prizePosition,
      },
      timestamp: serverTimestamp(),
    })
  })
}

export async function approveWinner(winner, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const winnerId = winner.winnerId || winner.id
  const winnerRef = doc(db, 'winners', winnerId)
  const slotRef = doc(
    db,
    'winnerSlots',
    buildWinnerSlotId(winner.eventId, winner.subEventId, winner.prizePosition)
  )
  const lockRef = winner.registrationId
    ? doc(
        db,
        'winnerParticipantLocks',
        buildParticipantLockId(winner.eventId, winner.subEventId, winner.registrationId)
      )
    : null
  const auditRef = doc(collection(db, 'auditLogs'))

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(winnerRef)
    if (!snap.exists()) throw new Error('Winner record not found.')
    const current = snap.data()
    if (current.status !== WINNER_STATUS.PENDING) {
      throw new Error('Only PENDING entries can be approved.')
    }

    const now = serverTimestamp()
    tx.update(winnerRef, {
      status: WINNER_STATUS.APPROVED,
      isPublished: false,
      verifiedAt: now,
      verifiedBy: adminEmail,
      rejectionReason: '',
      updatedAt: now,
    })
    tx.set(slotRef, { status: WINNER_STATUS.APPROVED, updatedAt: now }, { merge: true })
    if (lockRef) tx.set(lockRef, { status: WINNER_STATUS.APPROVED, updatedAt: now }, { merge: true })
    tx.set(auditRef, {
      logId: auditRef.id,
      action: 'APPROVE_WINNER',
      actorType: 'ADMIN',
      recordId: winnerId,
      performedBy: adminEmail,
      oldValues: { status: current.status },
      newValues: { status: WINNER_STATUS.APPROVED },
      timestamp: now,
    })
  })
}

export async function publishWinner(winner, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const winnerId = winner.winnerId || winner.id
  const winnerRef = doc(db, 'winners', winnerId)
  const slotRef = doc(
    db,
    'winnerSlots',
    buildWinnerSlotId(winner.eventId, winner.subEventId, winner.prizePosition)
  )
  const lockRef = winner.registrationId
    ? doc(
        db,
        'winnerParticipantLocks',
        buildParticipantLockId(winner.eventId, winner.subEventId, winner.registrationId)
      )
    : null
  const auditRef = doc(collection(db, 'auditLogs'))

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(winnerRef)
    if (!snap.exists()) throw new Error('Winner record not found.')
    const current = snap.data()
    if (current.status !== WINNER_STATUS.APPROVED) {
      throw new Error('Only APPROVED winners can be published.')
    }

    const now = serverTimestamp()
    tx.update(winnerRef, {
      status: WINNER_STATUS.PUBLISHED,
      isPublished: true,
      publishedAt: now,
      publishedBy: adminEmail,
      updatedAt: now,
    })
    tx.set(slotRef, { status: WINNER_STATUS.PUBLISHED, updatedAt: now }, { merge: true })
    if (lockRef) tx.set(lockRef, { status: WINNER_STATUS.PUBLISHED, updatedAt: now }, { merge: true })
    tx.set(auditRef, {
      logId: auditRef.id,
      action: 'PUBLISH_WINNER',
      actorType: 'ADMIN',
      recordId: winnerId,
      performedBy: adminEmail,
      oldValues: { status: current.status, isPublished: current.isPublished },
      newValues: { status: WINNER_STATUS.PUBLISHED, isPublished: true },
      timestamp: now,
    })
  })
}

export async function unpublishWinner(winner, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const winnerId = winner.winnerId || winner.id
  const winnerRef = doc(db, 'winners', winnerId)
  const slotRef = doc(
    db,
    'winnerSlots',
    buildWinnerSlotId(winner.eventId, winner.subEventId, winner.prizePosition)
  )
  const lockRef = winner.registrationId
    ? doc(
        db,
        'winnerParticipantLocks',
        buildParticipantLockId(winner.eventId, winner.subEventId, winner.registrationId)
      )
    : null
  const auditRef = doc(collection(db, 'auditLogs'))

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(winnerRef)
    if (!snap.exists()) throw new Error('Winner record not found.')
    const current = snap.data()
    if (current.status !== WINNER_STATUS.PUBLISHED) {
      throw new Error('Only PUBLISHED winners can be unpublished.')
    }

    const now = serverTimestamp()
    tx.update(winnerRef, {
      status: WINNER_STATUS.APPROVED,
      isPublished: false,
      publishedAt: null,
      updatedAt: now,
    })
    tx.set(slotRef, { status: WINNER_STATUS.APPROVED, updatedAt: now }, { merge: true })
    if (lockRef) tx.set(lockRef, { status: WINNER_STATUS.APPROVED, updatedAt: now }, { merge: true })
    tx.set(auditRef, {
      logId: auditRef.id,
      action: 'UNPUBLISH_WINNER',
      actorType: 'ADMIN',
      recordId: winnerId,
      performedBy: adminEmail,
      oldValues: { status: current.status, isPublished: current.isPublished },
      newValues: { status: WINNER_STATUS.APPROVED, isPublished: false },
      timestamp: now,
    })
  })
}

export async function rejectWinner(winner, rejectionReason, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const reason = sanitizeText(rejectionReason)
  if (reason.length < 3) throw new Error('Please provide a clear rejection reason.')

  const winnerId = winner.winnerId || winner.id
  const winnerRef = doc(db, 'winners', winnerId)
  const slotRef = doc(
    db,
    'winnerSlots',
    buildWinnerSlotId(winner.eventId, winner.subEventId, winner.prizePosition)
  )
  const lockRef = winner.registrationId
    ? doc(
        db,
        'winnerParticipantLocks',
        buildParticipantLockId(winner.eventId, winner.subEventId, winner.registrationId)
      )
    : null
  const auditRef = doc(collection(db, 'auditLogs'))

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(winnerRef)
    if (!snap.exists()) throw new Error('Winner record not found.')
    const current = snap.data()
    if (current.status === WINNER_STATUS.REJECTED) {
      throw new Error('This entry is already rejected.')
    }

    const now = serverTimestamp()
    tx.update(winnerRef, {
      status: WINNER_STATUS.REJECTED,
      isPublished: false,
      rejectionReason: reason,
      verifiedAt: now,
      verifiedBy: adminEmail,
      updatedAt: now,
    })
    tx.set(slotRef, { status: WINNER_STATUS.REJECTED, updatedAt: now }, { merge: true })
    if (lockRef) tx.set(lockRef, { status: WINNER_STATUS.REJECTED, updatedAt: now }, { merge: true })
    tx.set(auditRef, {
      logId: auditRef.id,
      action: 'REJECT_WINNER',
      actorType: 'ADMIN',
      recordId: winnerId,
      performedBy: adminEmail,
      reason,
      oldValues: { status: current.status, isPublished: current.isPublished },
      newValues: { status: WINNER_STATUS.REJECTED, isPublished: false, rejectionReason: reason },
      timestamp: now,
    })
  })
}

export async function editWinnerAsAdmin(winner, formValues, adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const winnerId = winner.winnerId || winner.id
  const winnerRef = doc(db, 'winners', winnerId)
  const auditRef = doc(collection(db, 'auditLogs'))

  const oldRegId = normalizeRegistrationId(winner.registrationId || '')
  const newRegId = normalizeRegistrationId(formValues.registrationId || '')
  const newPrize = formValues.prizePosition
  const oldSlotId = buildWinnerSlotId(winner.eventId, winner.subEventId, winner.prizePosition)
  const newSlotId = buildWinnerSlotId(winner.eventId, winner.subEventId, newPrize)
  const oldLockId = oldRegId
    ? buildParticipantLockId(winner.eventId, winner.subEventId, oldRegId)
    : null
  const newLockId = newRegId
    ? buildParticipantLockId(winner.eventId, winner.subEventId, newRegId)
    : null

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(winnerRef)
    if (!snap.exists()) throw new Error('Winner record not found.')
    const current = snap.data()

    if (oldSlotId !== newSlotId && current.status !== WINNER_STATUS.REJECTED) {
      const nextSlot = await tx.get(doc(db, 'winnerSlots', newSlotId))
      if (nextSlot.exists() && nextSlot.data().status !== WINNER_STATUS.REJECTED) {
        throw new Error(`${newPrize} is already assigned to another entry in this sub-event.`)
      }
      tx.delete(doc(db, 'winnerSlots', oldSlotId))
      tx.set(doc(db, 'winnerSlots', newSlotId), {
        winnerId,
        coordinatorId: current.coordinatorId,
        status: current.status,
        updatedAt: serverTimestamp(),
      })
    }

    if (oldLockId !== newLockId && current.status !== WINNER_STATUS.REJECTED) {
      if (newLockId) {
        const nextLock = await tx.get(doc(db, 'winnerParticipantLocks', newLockId))
        if (nextLock.exists() && nextLock.data().status !== WINNER_STATUS.REJECTED) {
          throw new Error(`Registration ID "${newRegId}" is already entered in this event.`)
        }
        tx.set(doc(db, 'winnerParticipantLocks', newLockId), {
          winnerId,
          coordinatorId: current.coordinatorId,
          status: current.status,
          updatedAt: serverTimestamp(),
        })
      }
      if (oldLockId) {
        tx.delete(doc(db, 'winnerParticipantLocks', oldLockId))
      }
    }

    const updated = {
      participantName: sanitizeText(formValues.participantName),
      registrationId: newRegId,
      collegeName: sanitizeText(formValues.collegeName),
      prizePosition: newPrize,
      teamName: sanitizeText(formValues.teamName || ''),
      teamMembers: cleanTeamMembers(formValues.teamMembers),
      remarks: sanitizeText(formValues.remarks || ''),
      updatedAt: serverTimestamp(),
    }

    tx.update(winnerRef, updated)
    tx.set(auditRef, {
      logId: auditRef.id,
      action: 'ADMIN_EDIT_WINNER',
      actorType: 'ADMIN',
      recordId: winnerId,
      performedBy: adminEmail,
      reason: sanitizeText(formValues.editReason),
      oldValues: {
        participantName: current.participantName,
        registrationId: current.registrationId,
        collegeName: current.collegeName,
        prizePosition: current.prizePosition,
        teamName: current.teamName || '',
      },
      newValues: {
        participantName: updated.participantName,
        registrationId: updated.registrationId,
        collegeName: updated.collegeName,
        prizePosition: updated.prizePosition,
        teamName: updated.teamName,
      },
      timestamp: serverTimestamp(),
    })
  })
}

