import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from './firebaseClient'
import { OFFICIAL_EVENTS_CATALOG, WINNER_STATUS } from '../utils/constants'
import {
  buildParticipantLockId,
  buildWinnerSlotId,
  hashAccessCode,
} from '../utils/crypto'
import { createAuditLog } from './auditService'

/**
 * Seeds or updates the 9 official INTERFACE / SYNORA 2026 events and sub-events.
 * Any older superseded sub-events from previous catalog versions are deactivated
 * (without deleting them if winners already reference them).
 */
export async function seedOfficialMeetEvents(adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const batch = writeBatch(db)
  const now = serverTimestamp()

  const validSubEventIds = new Set()

  for (const evt of OFFICIAL_EVENTS_CATALOG) {
    batch.set(
      doc(db, 'events', evt.eventId),
      {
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
      },
      { merge: true }
    )

    for (const sub of evt.subEvents) {
      validSubEventIds.add(sub.subEventId)
      batch.set(
        doc(db, 'subEvents', sub.subEventId),
        {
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
        },
        { merge: true }
      )
    }
  }

  // Deactivate superseded sub-events from older catalog naming so dropdowns stay clean
  const existingSubSnap = await getDocs(collection(db, 'subEvents'))
  const officialEventIds = new Set(OFFICIAL_EVENTS_CATALOG.map((e) => e.eventId))
  existingSubSnap.docs.forEach((d) => {
    const data = d.data()
    if (officialEventIds.has(data.eventId) && !validSubEventIds.has(d.id)) {
      batch.set(d.ref, { isActive: false, updatedAt: now }, { merge: true })
    }
  })

  await batch.commit()
  await createAuditLog({
    action: 'SEED_OFFICIAL_EVENTS',
    recordId: 'official-events-2026',
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
    newValues: { eventCount: OFFICIAL_EVENTS_CATALOG.length },
  })
}

/**
 * Seeds clearly-labeled sample test data (participants, colleges, coordinator code, 3 sample winners)
 * strictly tagged isSampleData: true so admins can remove all test data before the real meet.
 */
export async function seedSampleTestData(adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const batch = writeBatch(db)
  const now = serverTimestamp()

  const sampleColleges = [
    { collegeId: 'col-abc-college', collegeName: 'ABC College' },
    { collegeId: 'col-xyz-college', collegeName: 'XYZ College' },
    { collegeId: 'col-pqr-college', collegeName: 'PQR College' },
  ]

  for (const col of sampleColleges) {
    batch.set(
      doc(db, 'colleges', col.collegeId),
      { ...col, isSampleData: true, createdAt: now, updatedAt: now },
      { merge: true }
    )
  }

  const sampleParticipants = [
    {
      participantId: 'ICM26-001',
      registrationId: 'ICM26-001',
      participantName: 'Arun Kumar',
      collegeId: 'col-abc-college',
      collegeName: 'ABC College',
      email: 'arun.sample@example.edu',
      teamId: '',
    },
    {
      participantId: 'ICM26-002',
      registrationId: 'ICM26-002',
      participantName: 'Priya',
      collegeId: 'col-xyz-college',
      collegeName: 'XYZ College',
      email: 'priya.sample@example.edu',
      teamId: '',
    },
    {
      participantId: 'ICM26-003',
      registrationId: 'ICM26-003',
      participantName: 'Karthik',
      collegeId: 'col-pqr-college',
      collegeName: 'PQR College',
      email: 'karthik.sample@example.edu',
      teamId: '',
    },
  ]

  for (const p of sampleParticipants) {
    batch.set(
      doc(db, 'participants', p.participantId),
      { ...p, isSampleData: true, createdAt: now, updatedAt: now },
      { merge: true }
    )
    batch.set(
      doc(db, 'participantDirectory', p.registrationId),
      {
        participantId: p.participantId,
        registrationId: p.registrationId,
        participantName: p.participantName,
        collegeId: p.collegeId,
        collegeName: p.collegeName,
        teamId: p.teamId,
        isSampleData: true,
        updatedAt: now,
      },
      { merge: true }
    )
  }

  // Ensure the 3 events for sample winners exist
  const sampleEvents = OFFICIAL_EVENTS_CATALOG.filter((e) =>
    ['evt-prompt-engineering', 'evt-paper-presentation', 'evt-debugging'].includes(e.eventId)
  )
  for (const evt of sampleEvents) {
    batch.set(
      doc(db, 'events', evt.eventId),
      {
        eventId: evt.eventId,
        eventCode: evt.eventCode || '',
        eventName: evt.eventName,
        category: evt.category,
        venue: evt.venue,
        inchargeName: evt.inchargeName || '',
        inchargeContact: evt.inchargeContact || '',
        description: evt.description,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    )
    for (const sub of evt.subEvents) {
      batch.set(
        doc(db, 'subEvents', sub.subEventId),
        {
          subEventId: sub.subEventId,
          eventId: evt.eventId,
          subEventName: sub.subEventName,
          venue: sub.venue,
          prizeConfiguration: sub.prizeConfiguration,
          isTeamEvent: sub.isTeamEvent,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true }
      )
    }
  }

  // Sample coordinator (access code: SAMPLE-2026, stored strictly as SHA-256 hash)
  const sampleCode = 'SAMPLE-2026'
  const sampleHash = await hashAccessCode(sampleCode)
  const sampleCoordId = 'coord_sample_demo'
  const assignedEventIds = sampleEvents.map((e) => e.eventId)

  batch.set(doc(db, 'coordinators', sampleCoordId), {
    coordinatorId: sampleCoordId,
    label: 'Sample Test Coordinator',
    assignedEventIds,
    assignedSubEventIds: [],
    accessCodeHash: sampleHash,
    codeHint: 'SAMP••••26',
    isActive: true,
    isSampleData: true,
    createdAt: now,
    updatedAt: now,
  })
  batch.set(doc(db, 'coordinatorAccessIndex', sampleHash), {
    coordinatorId: sampleCoordId,
    label: 'Sample Test Coordinator',
    assignedEventIds,
    assignedSubEventIds: [],
    isActive: true,
    isSampleData: true,
    updatedAt: now,
  })

  const sampleWinners = [
    {
      winnerId: 'sample-win-arun',
      eventId: 'evt-prompt-engineering',
      eventName: 'PROMPTX',
      category: 'Technical',
      subEventId: 'sub-promptx-main',
      subEventName: 'PromptX (AI Prompt Engineering)',
      venue: 'Lab-II (Opposite to VC Hall)',
      participantId: 'ICM26-001',
      participantName: 'Arun Kumar',
      registrationId: 'ICM26-001',
      collegeName: 'ABC College',
      prizePosition: 'First Prize',
      status: WINNER_STATUS.PUBLISHED,
      isPublished: true,
    },
    {
      winnerId: 'sample-win-priya',
      eventId: 'evt-paper-presentation',
      eventName: 'PAPER PRESENTATION',
      category: 'Technical',
      subEventId: 'sub-paper-ug',
      subEventName: "UG Category – Tech Vista '26",
      venue: 'VC Hall',
      participantId: 'ICM26-002',
      participantName: 'Priya',
      registrationId: 'ICM26-002',
      collegeName: 'XYZ College',
      prizePosition: 'First Prize',
      status: WINNER_STATUS.PUBLISHED,
      isPublished: true,
    },
    {
      winnerId: 'sample-win-karthik',
      eventId: 'evt-debugging',
      eventName: 'BUG BUSTERS',
      category: 'Technical',
      subEventId: 'sub-bug-busters-main',
      subEventName: 'Bug Busters (Debugging)',
      venue: 'Lab II',
      participantId: 'ICM26-003',
      participantName: 'Karthik',
      registrationId: 'ICM26-003',
      collegeName: 'PQR College',
      prizePosition: 'Second Prize',
      status: WINNER_STATUS.PENDING,
      isPublished: false,
    },
  ]

  for (const w of sampleWinners) {
    batch.set(doc(db, 'winners', w.winnerId), {
      ...w,
      teamName: '',
      teamMembers: [],
      coordinatorId: sampleCoordId,
      coordinatorName: 'Sample Test Coordinator',
      remarks: 'Sample development test record',
      rejectionReason: '',
      submittedAt: now,
      verifiedAt: w.isPublished ? now : null,
      publishedAt: w.isPublished ? now : null,
      updatedAt: now,
      isSampleData: true,
    })

    const slotId = buildWinnerSlotId(w.eventId, w.subEventId, w.prizePosition)
    const lockId = buildParticipantLockId(w.eventId, w.subEventId, w.registrationId)
    batch.set(doc(db, 'winnerSlots', slotId), {
      winnerId: w.winnerId,
      coordinatorId: sampleCoordId,
      status: w.status,
      isSampleData: true,
      updatedAt: now,
    })
    batch.set(doc(db, 'winnerParticipantLocks', lockId), {
      winnerId: w.winnerId,
      coordinatorId: sampleCoordId,
      status: w.status,
      isSampleData: true,
      updatedAt: now,
    })
  }

  await batch.commit()
  await createAuditLog({
    action: 'SEED_SAMPLE_DATA',
    recordId: 'sample-test-data',
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
    newValues: { sampleWinners: 3, sampleCoordinatorCodeHint: 'SAMP••••26' },
  })

  return { sampleCoordinatorCode: sampleCode }
}

/**
 * Removes all documents tagged isSampleData: true before the live event.
 */
export async function purgeSampleTestData(adminEmail) {
  if (!db) throw new Error('Firebase is not configured.')
  const targetCollections = [
    'winners',
    'winnerSlots',
    'winnerParticipantLocks',
    'participants',
    'participantDirectory',
    'colleges',
    'coordinators',
    'coordinatorAccessIndex',
  ]

  let deletedCount = 0
  const refsToDelete = []

  for (const colName of targetCollections) {
    const snap = await getDocs(
      query(collection(db, colName), where('isSampleData', '==', true))
    )
    snap.docs.forEach((d) => {
      refsToDelete.push(d.ref)
    })
  }

  for (let i = 0; i < refsToDelete.length; i += 450) {
    const batch = writeBatch(db)
    const slice = refsToDelete.slice(i, i + 450)
    slice.forEach((ref) => batch.delete(ref))
    await batch.commit()
    deletedCount += slice.length
  }

  await createAuditLog({
    action: 'PURGE_SAMPLE_DATA',
    recordId: 'sample-test-data',
    performedBy: adminEmail || 'Admin',
    actorType: 'ADMIN',
    newValues: { deletedCount },
  })
  return deletedCount
}
