const { onCall, HttpsError } = require('firebase-functions/v2/https')
const { initializeApp } = require('firebase-admin/app')
const { getFirestore, FieldValue } = require('firebase-admin/firestore')
const { getAuth } = require('firebase-admin/auth')
const crypto = require('crypto')

initializeApp()
const db = getFirestore()
const adminAuth = getAuth()

function sha256(code) {
  return crypto
    .createHash('sha256')
    .update(String(code || '').trim().toUpperCase())
    .digest('hex')
}

function normalizeRegId(regId) {
  return String(regId || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
}

function buildSlotKey(eventId, subEventId, prizePosition) {
  return `${eventId}__${subEventId}__${prizePosition}`
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '-')
}

function buildParticipantKey(eventId, subEventId, registrationId) {
  return `${eventId}__${subEventId}__${normalizeRegId(registrationId)}`
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '-')
}

/**
 * Verifies a coordinator access code against hashed codes in Firestore
 * and returns a Firebase custom auth token scoped to that coordinatorId.
 */
exports.verifyCoordinatorAccessCode = onCall(async (request) => {
  const rawCode = request.data?.accessCode
  if (!rawCode || typeof rawCode !== 'string' || rawCode.trim().length < 4) {
    throw new HttpsError('invalid-argument', 'A valid access code is required.')
  }

  const hash = sha256(rawCode)
  const snap = await db
    .collection('coordinators')
    .where('accessCodeHash', '==', hash)
    .where('isActive', '==', true)
    .limit(1)
    .get()

  if (snap.empty) {
    throw new HttpsError('permission-denied', 'Invalid or inactive coordinator access code.')
  }

  const coordDoc = snap.docs[0]
  const coord = coordDoc.data()
  const customToken = await adminAuth.createCustomToken(`coord_${coordDoc.id}`, {
    role: 'coordinator',
    coordinatorId: coordDoc.id,
    assignedEventIds: coord.assignedEventIds || [],
  })

  return {
    customToken,
    coordinator: {
      coordinatorId: coordDoc.id,
      label: coord.label || 'Event Coordinator',
      assignedEventIds: coord.assignedEventIds || [],
      assignedSubEventIds: coord.assignedSubEventIds || [],
    },
  }
})

/**
 * Looks up non-sensitive participant fields by registrationId without exposing emails.
 */
exports.lookupParticipantByRegId = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.')
  }
  const regId = normalizeRegId(request.data?.registrationId)
  if (!regId) {
    throw new HttpsError('invalid-argument', 'Registration ID is required.')
  }

  const snap = await db
    .collection('participants')
    .where('registrationId', '==', regId)
    .limit(1)
    .get()

  if (snap.empty) {
    return { found: false, participant: null }
  }

  const data = snap.docs[0].data()
  return {
    found: true,
    participant: {
      participantId: snap.docs[0].id,
      registrationId: data.registrationId,
      participantName: data.participantName,
      collegeId: data.collegeId || '',
      collegeName: data.collegeName || '',
      teamId: data.teamId || '',
    },
  }
})

/**
 * Server-side transactional winner submission with duplicate prevention and audit logging.
 */
exports.submitWinnerEntry = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.')
  }

  const payload = request.data || {}
  const coordinatorId = request.auth.token?.coordinatorId || payload.coordinatorId
  if (!coordinatorId) {
    throw new HttpsError('permission-denied', 'Coordinator authorization is required.')
  }

  const coordRef = db.collection('coordinators').doc(coordinatorId)
  const eventRef = db.collection('events').doc(payload.eventId)
  const subEventRef = db.collection('subEvents').doc(payload.subEventId)
  const slotRef = db
    .collection('winnerSlots')
    .doc(buildSlotKey(payload.eventId, payload.subEventId, payload.prizePosition))
  const participantLockRef = db
    .collection('winnerParticipantLocks')
    .doc(buildParticipantKey(payload.eventId, payload.subEventId, payload.registrationId))
  const winnerRef = db.collection('winners').doc()
  const auditRef = db.collection('auditLogs').doc()

  await db.runTransaction(async (tx) => {
    const [coordSnap, eventSnap, subEventSnap, slotSnap, partLockSnap] = await Promise.all([
      tx.get(coordRef),
      tx.get(eventRef),
      tx.get(subEventRef),
      tx.get(slotRef),
      tx.get(participantLockRef),
    ])

    if (!coordSnap.exists || !coordSnap.data().isActive) {
      throw new HttpsError('permission-denied', 'Coordinator access is inactive or invalid.')
    }
    const coordData = coordSnap.data()
    if (!(coordData.assignedEventIds || []).includes(payload.eventId)) {
      throw new HttpsError('permission-denied', 'You are not authorized for this event.')
    }
    if (!eventSnap.exists || !eventSnap.data().isActive) {
      throw new HttpsError('failed-precondition', 'Selected event is not active.')
    }
    if (!subEventSnap.exists || !subEventSnap.data().isActive) {
      throw new HttpsError('failed-precondition', 'Selected sub-event is not active.')
    }
    if (slotSnap.exists && slotSnap.data().status !== 'REJECTED') {
      throw new HttpsError(
        'already-exists',
        `A winner for ${payload.prizePosition} in this sub-event has already been submitted.`
      )
    }
    if (partLockSnap.exists && partLockSnap.data().status !== 'REJECTED') {
      throw new HttpsError(
        'already-exists',
        'This participant/registration ID already has an entry in this sub-event.'
      )
    }

    const now = FieldValue.serverTimestamp()
    const cleanRegId = normalizeRegId(payload.registrationId)
    const winnerData = {
      winnerId: winnerRef.id,
      eventId: payload.eventId,
      eventName: eventSnap.data().eventName,
      category: eventSnap.data().category || '',
      subEventId: payload.subEventId,
      subEventName: subEventSnap.data().subEventName,
      venue: subEventSnap.data().venue || eventSnap.data().venue || '',
      participantId: payload.participantId || '',
      participantName: String(payload.participantName).trim(),
      registrationId: cleanRegId,
      collegeName: String(payload.collegeName).trim(),
      prizePosition: payload.prizePosition,
      teamName: String(payload.teamName || '').trim(),
      teamMembers: Array.isArray(payload.teamMembers) ? payload.teamMembers : [],
      coordinatorId,
      coordinatorName: String(payload.coordinatorName || coordData.label || '').trim(),
      submittedByUid: request.auth.uid,
      remarks: String(payload.remarks || '').trim(),
      status: 'PENDING',
      isPublished: false,
      rejectionReason: '',
      submittedAt: now,
      verifiedAt: null,
      publishedAt: null,
      updatedAt: now,
      isSampleData: false,
    }

    tx.set(winnerRef, winnerData)
    tx.set(slotRef, {
      winnerId: winnerRef.id,
      coordinatorId,
      status: 'PENDING',
      updatedAt: now,
    })
    tx.set(participantLockRef, {
      winnerId: winnerRef.id,
      coordinatorId,
      status: 'PENDING',
      updatedAt: now,
    })
    tx.set(auditRef, {
      logId: auditRef.id,
      action: 'SUBMIT_WINNER',
      actorType: 'COORDINATOR',
      coordinatorId,
      recordId: winnerRef.id,
      performedBy: winnerData.coordinatorName || coordinatorId,
      oldValues: null,
      newValues: {
        eventName: winnerData.eventName,
        subEventName: winnerData.subEventName,
        participantName: winnerData.participantName,
        registrationId: winnerData.registrationId,
        prizePosition: winnerData.prizePosition,
        status: 'PENDING',
      },
      timestamp: now,
    })
  })

  return { winnerId: winnerRef.id, status: 'PENDING' }
})

