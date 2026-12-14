/**
 * End-to-end integration test against real Firebase Auth + Firestore Emulators + firestore.rules.
 */
process.env.NO_PROXY = '127.0.0.1,localhost'
process.env.no_proxy = '127.0.0.1,localhost'

import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { initializeApp } from 'firebase/app'
import {
  connectAuthEmulator,
  getAuth,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'

const app = initializeApp({
  apiKey: 'demo-api-key',
  authDomain: 'demo-eventsync.firebaseapp.com',
  projectId: 'demo-eventsync',
  appId: '1:000000000000:web:demo',
})

const auth = getAuth(app)
const db = getFirestore(app)
connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
connectFirestoreEmulator(db, '127.0.0.1', 8080)

function sha256(code) {
  return crypto.createHash('sha256').update(code.trim().toUpperCase()).digest('hex')
}

async function expectDenied(promise, label) {
  let failed = false
  try {
    await promise
  } catch (err) {
    failed = true
    assert.ok(
      err.code === 'permission-denied' || String(err.message).toLowerCase().includes('permission'),
      `${label}: unexpected error ${err.code} ${err.message}`
    )
  }
  assert.ok(failed, `${label}: expected permission-denied error, but operation succeeded`)
}

async function submitWinnerTx(coordSession, { eventId, subEventId, regId, name, college, prize }) {
  const slotId = `${eventId}__${subEventId}__${prize}`.toLowerCase().replace(/[^a-z0-9_]+/g, '-')
  const lockId = `${eventId}__${subEventId}__${regId}`.toLowerCase().replace(/[^a-z0-9_]+/g, '-')
  const winnerRef = doc(collection(db, 'winners'))
  const auditRef = doc(collection(db, 'auditLogs'))

  await runTransaction(db, async (tx) => {
    const slotRef = doc(db, 'winnerSlots', slotId)
    const lockRef = doc(db, 'winnerParticipantLocks', lockId)
    const [slotSnap, lockSnap] = await Promise.all([tx.get(slotRef), tx.get(lockRef)])
    if (slotSnap.exists() && slotSnap.data().status !== 'REJECTED') {
      throw new Error('DUPLICATE_PRIZE_SLOT')
    }
    if (lockSnap.exists() && lockSnap.data().status !== 'REJECTED') {
      throw new Error('DUPLICATE_PARTICIPANT')
    }

    const now = serverTimestamp()
    tx.set(winnerRef, {
      winnerId: winnerRef.id,
      eventId,
      eventName: 'Prompt Engineering – PromptX',
      subEventId,
      subEventName: 'Level 1 – AI Video Creation',
      participantName: name,
      registrationId: regId,
      collegeName: college,
      prizePosition: prize,
      coordinatorId: coordSession.coordinatorId,
      coordinatorName: coordSession.label,
      submittedByUid: auth.currentUser.uid,
      status: 'PENDING',
      isPublished: false,
      verifiedAt: null,
      publishedAt: null,
      submittedAt: now,
      updatedAt: now,
      isSampleData: false,
    })
    tx.set(slotRef, {
      winnerId: winnerRef.id,
      coordinatorId: coordSession.coordinatorId,
      status: 'PENDING',
      updatedAt: now,
    })
    tx.set(lockRef, {
      winnerId: winnerRef.id,
      coordinatorId: coordSession.coordinatorId,
      status: 'PENDING',
      updatedAt: now,
    })
    tx.set(auditRef, {
      logId: auditRef.id,
      action: 'SUBMIT_WINNER',
      actorType: 'COORDINATOR',
      coordinatorId: coordSession.coordinatorId,
      recordId: winnerRef.id,
      performedBy: coordSession.label,
      timestamp: now,
    })
  })
  return winnerRef.id
}

async function main() {
  // 1. Public unauthenticated checks
  const eventsSnap = await getDocs(collection(db, 'events'))
  assert.equal(eventsSnap.size, 9, 'Expected 9 seeded events')

  await expectDenied(getDocs(collection(db, 'coordinators')), 'Public read coordinators')
  await expectDenied(getDocs(collection(db, 'participants')), 'Public read participants PII')

  // 2. Coordinator anonymous sign-in + access code lookup
  await signInAnonymously(auth)
  const coordHash = sha256('EV-MEET-2026')
  const indexSnap = await getDoc(doc(db, 'coordinatorAccessIndex', coordHash))
  assert.ok(indexSnap.exists(), 'Coordinator access hash index must exist')
  const coordSession = indexSnap.data()

  // Participant non-PII lookup
  const partSnap = await getDoc(doc(db, 'participantDirectory', 'ICM26-001'))
  assert.ok(partSnap.exists())
  assert.equal(partSnap.data().participantName, 'Arun Kumar')

  // Submit winner entry
  const winnerId1 = await submitWinnerTx(coordSession, {
    eventId: 'evt-prompt-engineering',
    subEventId: 'sub-promptx-level-1',
    regId: 'ICM26-001',
    name: 'Arun Kumar',
    college: 'ABC College',
    prize: 'First Prize',
  })

  // Coordinator history query (must satisfy firestore.rules list rule)
  const historySnap = await getDocs(
    query(
      collection(db, 'winners'),
      where('coordinatorId', '==', coordSession.coordinatorId),
      orderBy('submittedAt', 'desc')
    )
  )
  assert.equal(historySnap.size, 1, 'Coordinator should see 1 submitted winner')

  // Duplicate prize slot must fail
  await assert.rejects(
    submitWinnerTx(coordSession, {
      eventId: 'evt-prompt-engineering',
      subEventId: 'sub-promptx-level-1',
      regId: 'ICM26-002',
      name: 'Priya',
      college: 'XYZ College',
      prize: 'First Prize',
    }),
    /DUPLICATE_PRIZE_SLOT/
  )

  // Coordinator cannot publish directly
  await expectDenied(
    updateDoc(doc(db, 'winners', winnerId1), { status: 'PUBLISHED', isPublished: true }),
    'Coordinator direct publish'
  )

  await signOut(auth)

  // 3. Admin sign-in + Reject -> Coordinator Resubmit -> Approve -> Publish
  await signInWithEmailAndPassword(auth, 'admin@eventsync.local', 'Admin@2026')
  const adminDoc = await getDoc(doc(db, 'admins', auth.currentUser.uid))
  assert.ok(adminDoc.exists() && adminDoc.data().isActive === true, 'Admin doc verified')

  // Reject first entry
  await runTransaction(db, async (tx) => {
    const slotId = 'evt-prompt-engineering__sub-promptx-level-1__first-prize'
    const lockId = 'evt-prompt-engineering__sub-promptx-level-1__icm26-001'
    tx.update(doc(db, 'winners', winnerId1), {
      status: 'REJECTED',
      isPublished: false,
      rejectionReason: 'Test rejection to verify resubmission lock',
    })
    tx.set(doc(db, 'winnerSlots', slotId), { status: 'REJECTED' }, { merge: true })
    tx.set(doc(db, 'winnerParticipantLocks', lockId), { status: 'REJECTED' }, { merge: true })
  })
  await signOut(auth)

  // Coordinator resubmits same prize slot after rejection
  await signInAnonymously(auth)
  const winnerId2 = await submitWinnerTx(coordSession, {
    eventId: 'evt-prompt-engineering',
    subEventId: 'sub-promptx-level-1',
    regId: 'ICM26-002',
    name: 'Priya',
    college: 'XYZ College',
    prize: 'First Prize',
  })
  await signOut(auth)

  // Admin approves & publishes winnerId2
  await signInWithEmailAndPassword(auth, 'admin@eventsync.local', 'Admin@2026')
  // Cannot jump PENDING -> PUBLISHED directly
  await expectDenied(
    updateDoc(doc(db, 'winners', winnerId2), { status: 'PUBLISHED', isPublished: true }),
    'Admin skip APPROVED step'
  )
  await updateDoc(doc(db, 'winners', winnerId2), {
    status: 'APPROVED',
    isPublished: false,
    verifiedAt: serverTimestamp(),
  })
  await updateDoc(doc(db, 'winners', winnerId2), {
    status: 'PUBLISHED',
    isPublished: true,
    publishedAt: serverTimestamp(),
  })
  await signOut(auth)

  // 4. Public /live & /certificates query sees ONLY winnerId2 (not rejected winnerId1)
  const publishedSnap = await getDocs(
    query(
      collection(db, 'winners'),
      where('isPublished', '==', true),
      where('status', '==', 'PUBLISHED'),
      orderBy('publishedAt', 'desc')
    )
  )
  assert.equal(publishedSnap.size, 1)
  assert.equal(publishedSnap.docs[0].data().participantName, 'Priya')

  console.log('E2E_FIRESTORE_RULES_AND_WORKFLOWS_PASSED')
  process.exit(0)
}

main().catch((err) => {
  console.error('E2E TEST FAILED:', err)
  process.exit(1)
})

