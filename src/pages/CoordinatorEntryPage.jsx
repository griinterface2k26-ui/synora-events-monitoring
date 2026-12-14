import { useEffect, useMemo, useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  CheckCircle,
  ClipboardCheck,
  Edit3,
  LogOut,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react'
import { winnerSubmissionSchema } from '../schemas/winnerSchema'
import { subscribeEvents, subscribeSubEvents } from '../services/eventService'
import {
  lookupParticipantByRegistrationId,
  subscribeColleges,
} from '../services/participantService'
import {
  submitWinnerEntry,
  subscribeCoordinatorWinners,
  updatePendingWinnerEntry,
} from '../services/winnerService'
import { DEFAULT_PRIZE_CONFIG, WINNER_STATUS } from '../utils/constants'
import { formatDateTime } from '../utils/formatters'
import { useToast } from '../contexts/ToastContext'
import { AccessCodeGate } from '../components/coordinator/AccessCodeGate'
import { SubmissionPreviewModal } from '../components/coordinator/SubmissionPreviewModal'
import { PendingEditModal } from '../components/coordinator/PendingEditModal'
import { FormField, inputClass } from '../components/common/FormField'
import { DataTable } from '../components/common/DataTable'
import { PrizeBadge, StatusBadge } from '../components/common/StatusBadge'

export function CoordinatorEntryPage() {
  const toast = useToast()
  const [coordinatorSession, setCoordinatorSession] = useState(null)
  const [events, setEvents] = useState([])
  const [subEvents, setSubEvents] = useState([])
  const [colleges, setColleges] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [selectedCategory, setSelectedCategory] = useState('')
  const [lookupStatus, setLookupStatus] = useState(null) // { found, message }
  const [lookingUp, setLookingUp] = useState(false)
  const [previewData, setPreviewData] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [editingEntry, setEditingEntry] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)

  useEffect(() => {
    const u1 = subscribeEvents((rows) => setEvents(rows.filter((e) => e.isActive !== false)))
    const u2 = subscribeSubEvents((rows) => setSubEvents(rows.filter((s) => s.isActive !== false)))
    const u3 = subscribeColleges(setColleges)
    return () => {
      u1()
      u2()
      u3()
    }
  }, [])

  useEffect(() => {
    if (!coordinatorSession?.coordinatorId) return () => {}
    return subscribeCoordinatorWinners(
      coordinatorSession.coordinatorId,
      setSubmissions,
      (err) => toast.error('Sync Error', err?.message || 'Unable to load venue submission history.')
    )
  }, [coordinatorSession, toast])

  const authorizedEvents = useMemo(() => {
    if (!coordinatorSession) return []
    const allowed = new Set(coordinatorSession.assignedEventIds || [])
    return events.filter((e) => allowed.has(e.eventId || e.id))
  }, [events, coordinatorSession])

  const categories = useMemo(
    () => Array.from(new Set(authorizedEvents.map((e) => e.category).filter(Boolean))),
    [authorizedEvents]
  )

  const filteredEvents = useMemo(() => {
    if (!selectedCategory) return authorizedEvents
    return authorizedEvents.filter((e) => e.category === selectedCategory)
  }, [authorizedEvents, selectedCategory])

  const {
    register,
    control,
    watch,
    setValue,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(winnerSubmissionSchema),
    defaultValues: {
      eventId: '',
      subEventId: '',
      registrationId: '',
      participantName: '',
      collegeName: '',
      prizePosition: 'First Prize',
      teamName: '',
      teamMembers: [],
      coordinatorName: '',
      remarks: '',
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'teamMembers' })

  const watchEventId = watch('eventId')
  const watchSubEventId = watch('subEventId')
  const watchRegId = watch('registrationId')

  useEffect(() => {
    if (coordinatorSession?.label) {
      setValue('coordinatorName', coordinatorSession.label)
    }
  }, [coordinatorSession, setValue])

  const availableSubEvents = useMemo(() => {
    if (!watchEventId) return []
    const base = subEvents.filter((s) => s.eventId === watchEventId)
    const scoped = coordinatorSession?.assignedSubEventIds || []
    if (scoped.length > 0) {
      return base.filter((s) => scoped.includes(s.subEventId || s.id))
    }
    return base
  }, [subEvents, watchEventId, coordinatorSession])

  const selectedEvent = useMemo(
    () => authorizedEvents.find((e) => (e.eventId || e.id) === watchEventId) || null,
    [authorizedEvents, watchEventId]
  )

  const selectedSubEvent = useMemo(
    () => availableSubEvents.find((s) => (s.subEventId || s.id) === watchSubEventId) || null,
    [availableSubEvents, watchSubEventId]
  )

  const prizeOptions = selectedSubEvent?.prizeConfiguration?.length
    ? selectedSubEvent.prizeConfiguration
    : DEFAULT_PRIZE_CONFIG

  useEffect(() => {
    if (availableSubEvents.length === 1) {
      setValue('subEventId', availableSubEvents[0].subEventId || availableSubEvents[0].id)
    } else if (!availableSubEvents.some((s) => (s.subEventId || s.id) === watchSubEventId)) {
      setValue('subEventId', '')
    }
  }, [availableSubEvents, watchSubEventId, setValue])

  const handleParticipantLookup = async () => {
    if (!watchRegId || watchRegId.trim().length < 3) return
    setLookingUp(true)
    setLookupStatus(null)
    try {
      const found = await lookupParticipantByRegistrationId(watchRegId)
      if (found) {
        setValue('participantName', found.participantName || '', { shouldValidate: true })
        setValue('collegeName', found.collegeName || '', { shouldValidate: true })
        setLookupStatus({
          found: true,
          message: `Matched participant: ${found.participantName} (${found.collegeName})`,
        })
      } else {
        setLookupStatus({
          found: false,
          message: 'Registration ID not in pre-registered directory. Enter verified details manually.',
        })
      }
    } catch {
      setLookupStatus({
        found: false,
        message: 'Lookup unavailable right now. Please enter participant details carefully.',
      })
    } finally {
      setLookingUp(false)
    }
  }

  const handleOpenPreview = (values) => {
    if (!selectedEvent || !selectedSubEvent) {
      toast.error('Missing selection', 'Please select a valid event and sub-event.')
      return
    }
    // Client-side duplicate hint before confirmation modal
    const duplicatePrize = submissions.find(
      (s) =>
        s.subEventId === values.subEventId &&
        s.prizePosition === values.prizePosition &&
        s.status !== WINNER_STATUS.REJECTED
    )
    if (duplicatePrize) {
      toast.error(
        'Duplicate Prize Entry',
        `${values.prizePosition} for ${selectedSubEvent.subEventName} was already submitted.`
      )
      return
    }

    const duplicateParticipant = submissions.find(
      (s) =>
        s.subEventId === values.subEventId &&
        s.registrationId?.toUpperCase() === values.registrationId.trim().toUpperCase() &&
        s.status !== WINNER_STATUS.REJECTED
    )
    if (duplicateParticipant) {
      toast.error(
        'Duplicate Participant',
        `Registration ID ${values.registrationId.toUpperCase()} already has an active entry in this sub-event.`
      )
      return
    }

    setPreviewData(values)
  }

  const handleFinalSubmit = async () => {
    if (!previewData || !selectedEvent || !selectedSubEvent) return
    setSubmitting(true)
    try {
      await submitWinnerEntry(previewData, {
        coordinatorSession,
        event: selectedEvent,
        subEvent: selectedSubEvent,
      })
      toast.success(
        'Winner Submitted',
        `${previewData.participantName} recorded as PENDING verification.`
      )
      setPreviewData(null)
      setLookupStatus(null)
      reset({
        eventId: previewData.eventId,
        subEventId: previewData.subEventId,
        registrationId: '',
        participantName: '',
        collegeName: '',
        prizePosition: prizeOptions[0] || 'First Prize',
        teamName: '',
        teamMembers: [],
        coordinatorName: previewData.coordinatorName,
        remarks: '',
      })
    } catch (err) {
      toast.error('Submission Failed', err?.message || 'Unable to submit winner entry.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSavePendingEdit = async (values) => {
    if (!editingEntry) return
    setSavingEdit(true)
    try {
      await updatePendingWinnerEntry(editingEntry, values, coordinatorSession)
      toast.success('Updated', 'Pending winner entry updated successfully.')
      setEditingEntry(null)
    } catch (err) {
      toast.error('Update Failed', err?.message || 'Could not update pending entry.')
    } finally {
      setSavingEdit(false)
    }
  }

  if (!coordinatorSession) {
    return <AccessCodeGate onVerified={setCoordinatorSession} />
  }

  const columns = [
    {
      key: 'event',
      header: 'Event / Sub-Event',
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.eventName}</p>
          <p className="text-xs text-slate-500">{r.subEventName}</p>
        </div>
      ),
    },
    {
      key: 'participant',
      header: 'Winner',
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.participantName}</p>
          <p className="text-xs font-mono text-slate-500">
            {r.registrationId} · <span className="font-sans">{r.collegeName}</span>
          </p>
        </div>
      ),
    },
    {
      key: 'prize',
      header: 'Prize',
      render: (r) => <PrizeBadge prize={r.prizePosition} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <div>
          <StatusBadge status={r.status} />
          {r.status === WINNER_STATUS.REJECTED && r.rejectionReason && (
            <p className="mt-1 text-xs text-red-600 max-w-[200px]">
              Reason: {r.rejectionReason}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      render: (r) => <span className="text-xs text-slate-500">{formatDateTime(r.submittedAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Action',
      render: (r) =>
        r.status === WINNER_STATUS.PENDING ? (
          <button
            type="button"
            onClick={() => setEditingEntry(r)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-navy hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" /> Edit
          </button>
        ) : (
          <span className="text-xs text-slate-400">Locked</span>
        ),
    },
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Coordinator Header Bar */}
      <div className="saas-card flex flex-col gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle className="h-3.5 w-3.5" />
            Verified Access: {coordinatorSession.label}
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-navy">
            Shared Winner Entry Portal
          </h1>
          <p className="text-sm text-slate-500">
            Authorized Events: {authorizedEvents.map((e) => e.eventName).join(', ') || 'None assigned'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCoordinatorSession(null)}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <LogOut className="h-4 w-4" />
          Switch Access Code
        </button>
      </div>

      {/* Submission Form */}
      <div className="saas-card rounded-2xl p-6 sm:p-7">
        <div className="mb-6 flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <ClipboardCheck className="h-5 w-5 text-royal" />
          <div>
            <h2 className="font-display text-lg font-bold text-navy">Submit Winner Details</h2>
            <p className="text-xs text-slate-500">
              All submissions enter as PENDING and require Central Admin verification before publication.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit(handleOpenPreview)} className="space-y-6">
          <div className="grid gap-5 md:grid-cols-3">
            <FormField label="Event Category" hint="Filter your assigned events">
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value)
                  setValue('eventId', '')
                  setValue('subEventId', '')
                }}
                className={inputClass}
              >
                <option value="">All Assigned Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Assigned Event" required error={errors.eventId?.message}>
              <select className={inputClass} {...register('eventId')}>
                <option value="">Select Event...</option>
                {filteredEvents.map((ev) => (
                  <option key={ev.id} value={ev.eventId || ev.id}>
                    {ev.eventName} ({ev.venue})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Sub-Event Name" required error={errors.subEventId?.message}>
              <select
                className={inputClass}
                disabled={!watchEventId}
                {...register('subEventId')}
              >
                <option value="">Select Sub-Event...</option>
                {availableSubEvents.map((sub) => (
                  <option key={sub.id} value={sub.subEventId || sub.id}>
                    {sub.subEventName}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <FormField
              label="Registration ID"
              required
              error={errors.registrationId?.message}
              hint="Click Lookup or tab out to auto-fill registered participant details."
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g., ICM26-001"
                  className={`${inputClass} font-mono uppercase`}
                  {...register('registrationId')}
                  onBlur={handleParticipantLookup}
                />
                <button
                  type="button"
                  onClick={handleParticipantLookup}
                  disabled={lookingUp || !watchRegId}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-navy hover:bg-slate-100 disabled:opacity-50"
                >
                  <Search className="h-3.5 w-3.5" />
                  {lookingUp ? 'Checking...' : 'Lookup'}
                </button>
              </div>
              {lookupStatus && (
                <p
                  className={`mt-1 flex items-center gap-1 text-xs ${
                    lookupStatus.found ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5 shrink-0" />
                  {lookupStatus.message}
                </p>
              )}
            </FormField>

            <FormField label="Participant Name" required error={errors.participantName?.message}>
              <input
                type="text"
                placeholder="Full name as required on certificate"
                className={inputClass}
                {...register('participantName')}
              />
            </FormField>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <FormField
              label="College Name"
              required
              error={errors.collegeName?.message}
              hint="Start typing to search colleges or enter full college name."
            >
              <input
                type="text"
                list="coordinator-colleges-list"
                placeholder="Search or enter college name"
                className={inputClass}
                {...register('collegeName')}
              />
              <datalist id="coordinator-colleges-list">
                {colleges.map((c) => (
                  <option key={c.id} value={c.collegeName} />
                ))}
              </datalist>
            </FormField>

            <FormField label="Prize Position" required error={errors.prizePosition?.message}>
              <select className={inputClass} {...register('prizePosition')}>
                {prizeOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          {/* Team Support */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-royal" />
                <span className="text-sm font-semibold text-navy">
                  Team Details {selectedSubEvent?.isTeamEvent ? '(Team Event)' : '(Optional)'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => append({ name: '', registrationId: '' })}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-royal hover:bg-blue-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Team Member
              </button>
            </div>

            <FormField label="Team Name (Optional)" error={errors.teamName?.message}>
              <input
                type="text"
                placeholder="e.g., CodeCrafters"
                className={inputClass}
                {...register('teamName')}
              />
            </FormField>

            {fields.length > 0 && (
              <div className="space-y-2.5">
                {fields.map((field, index) => (
                  <div key={field.id} className="flex flex-col gap-2 sm:flex-row sm:items-start">
                    <div className="flex-1">
                      <input
                        type="text"
                        placeholder={`Teammate ${index + 2} Full Name`}
                        className={inputClass}
                        {...register(`teamMembers.${index}.name`)}
                      />
                      {errors.teamMembers?.[index]?.name && (
                        <p className="mt-1 text-xs text-red-600">
                          {errors.teamMembers[index].name.message}
                        </p>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="Reg ID (optional)"
                      className={`${inputClass} sm:w-44 font-mono uppercase`}
                      {...register(`teamMembers.${index}.registrationId`)}
                    />
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-red-600 hover:bg-red-50"
                      aria-label="Remove team member"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <FormField label="Coordinator Name" required error={errors.coordinatorName?.message}>
              <input
                type="text"
                placeholder="Your full name"
                className={inputClass}
                {...register('coordinatorName')}
              />
            </FormField>

            <FormField label="Additional Remarks (Optional)" error={errors.remarks?.message}>
              <input
                type="text"
                placeholder="Any verification note for the Admin Desk"
                className={inputClass}
                {...register('remarks')}
              />
            </FormField>
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              className="rounded-xl bg-royal px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-royal-dark"
            >
              Preview & Verify Submission
            </button>
          </div>
        </form>
      </div>

      {/* Coordinator Submission History */}
      <div className="space-y-4">
        <div className="saas-card rounded-2xl px-5 py-4">
          <h2 className="font-display text-lg font-bold text-navy">
            Your Venue Submission History
          </h2>
          <p className="text-xs text-slate-600">
            Real-time status synced from Firestore. You can edit entries while they remain PENDING.
          </p>
        </div>

        <DataTable
          columns={columns}
          data={submissions}
          emptyTitle="No submissions yet"
          emptyDescription="Winner entries submitted using this access code will appear here immediately."
        />
      </div>

      <SubmissionPreviewModal
        open={Boolean(previewData)}
        data={previewData}
        event={selectedEvent}
        subEvent={selectedSubEvent}
        loading={submitting}
        onConfirm={handleFinalSubmit}
        onCancel={() => setPreviewData(null)}
      />

      <PendingEditModal
        open={Boolean(editingEntry)}
        winner={editingEntry}
        colleges={colleges}
        loading={savingEdit}
        onSave={handleSavePendingEdit}
        onClose={() => setEditingEntry(null)}
      />
    </div>
  )
}

