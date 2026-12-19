import { useEffect, useMemo, useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  CheckCircle,
  ClipboardCheck,
  Edit3,
  LogOut,
  Plus,
  Printer,
  Search,
  Trash2,
  User,
  UserCheck,
  Users,
} from 'lucide-react'
import { winnerSubmissionSchema } from '../schemas/winnerSchema'
import { subscribeEvents } from '../services/eventService'
import { subscribeColleges } from '../services/participantService'
import { lookupStudentByUniqueId } from '../services/registrationDbService'
import {
  submitWinnerEntry,
  subscribeCoordinatorWinners,
  updatePendingWinnerEntry,
} from '../services/winnerService'
import { DEFAULT_PRIZE_CONFIG, WINNER_STATUS } from '../utils/constants'
import { formatDateTime } from '../utils/formatters'
import { printHtmlTable } from '../utils/printTable'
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
  const [colleges, setColleges] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [selectedCategory, setSelectedCategory] = useState('')
  const [matchedStudent, setMatchedStudent] = useState(null)
  const [lookingUp, setLookingUp] = useState(false)
  const [lookupNotFound, setLookupNotFound] = useState(false)
  const [previewData, setPreviewData] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [editingEntry, setEditingEntry] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [entryType, setEntryType] = useState('individual')
  const [teamSize, setTeamSize] = useState(2)

  useEffect(() => {
    const u1 = subscribeEvents((rows) => setEvents(rows.filter((e) => e.isActive !== false)))
    const u2 = subscribeColleges(setColleges)
    return () => {
      u1()
      u2()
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

  const { fields, append, remove, replace } = useFieldArray({ control, name: 'teamMembers' })

  const watchEventId = watch('eventId')
  const watchRegId = watch('registrationId')
  const watchTeamMembers = watch('teamMembers')

  const handleEntryTypeChange = (nextType) => {
    setEntryType(nextType)
    const current = watchTeamMembers || []
    if (nextType === 'individual') {
      setValue('teamName', '')
      const first = current[0] || {
        name: watch('participantName') || '',
        registrationId: watchRegId || '',
      }
      replace([first])
    } else {
      const targetCount = Math.max(2, Math.min(10, teamSize || 2))
      setTeamSize(targetCount)
      const next = [...current]
      while (next.length < targetCount) {
        next.push({ name: '', registrationId: '' })
      }
      replace(next.slice(0, targetCount))
    }
  }

  const handleTeamSizeChange = (count) => {
    const targetCount = Math.max(2, Math.min(10, Number(count) || 2))
    setTeamSize(targetCount)
    const current = watchTeamMembers || []
    const next = [...current]
    while (next.length < targetCount) {
      next.push({ name: '', registrationId: '' })
    }
    replace(next.slice(0, targetCount))
  }

  useEffect(() => {
    if (coordinatorSession?.label) {
      setValue('coordinatorName', coordinatorSession.label)
    }
  }, [coordinatorSession, setValue])

  const selectedEvent = useMemo(
    () => authorizedEvents.find((e) => (e.eventId || e.id) === watchEventId) || null,
    [authorizedEvents, watchEventId]
  )

  const prizeOptions = DEFAULT_PRIZE_CONFIG

  useEffect(() => {
    if (filteredEvents.length === 1) {
      setValue('eventId', filteredEvents[0].eventId || filteredEvents[0].id)
    } else if (watchEventId && !filteredEvents.some((e) => (e.eventId || e.id) === watchEventId)) {
      setValue('eventId', '')
    }
  }, [filteredEvents, watchEventId, setValue])

  const handleLookupStudent = async () => {
    const raw = watchRegId?.trim()
    if (!raw || raw.length < 3) {
      setMatchedStudent(null)
      setLookupNotFound(false)
      return
    }
    setLookingUp(true)
    setLookupNotFound(false)
    try {
      const found = await lookupStudentByUniqueId(raw)
      if (found) {
        setMatchedStudent(found)
        const displayName = found.teamName || found.studentName || found.participantName || ''
        if (displayName) {
          setValue('participantName', displayName, { shouldValidate: true })
        }
        if (found.collegeName) {
          setValue('collegeName', found.collegeName, { shouldValidate: true })
        }
        if ((fields.length === 0 || entryType === 'individual') && (found.studentName || found.participantName)) {
          replace([
            {
              name: found.studentName || found.participantName,
              registrationId: found.uniqueId || found.registrationId || raw.toUpperCase(),
            },
          ])
        }
      } else {
        setMatchedStudent(null)
        setLookupNotFound(true)
      }
    } catch {
      setMatchedStudent(null)
    } finally {
      setLookingUp(false)
    }
  }

  const handleOpenPreview = (values) => {
    if (!selectedEvent) {
      toast.error('Missing selection', 'Please select a valid event.')
      return
    }
    // Client-side duplicate hint before confirmation modal
    const duplicatePrize = submissions.find(
      (s) =>
        s.eventId === values.eventId &&
        s.prizePosition === values.prizePosition &&
        s.status !== WINNER_STATUS.REJECTED
    )
    if (duplicatePrize) {
      toast.error(
        'Duplicate Prize Entry',
        `${values.prizePosition} for ${selectedEvent.eventName} was already submitted.`
      )
      return
    }

    const cleanReg = values.registrationId?.trim().toUpperCase()
    if (cleanReg) {
      const duplicateParticipant = submissions.find(
        (s) =>
          s.eventId === values.eventId &&
          s.registrationId?.toUpperCase() === cleanReg &&
          s.status !== WINNER_STATUS.REJECTED
      )
      if (duplicateParticipant) {
        toast.error(
          'Duplicate Participant',
          `Registration ID ${cleanReg} already has an active entry in this event.`
        )
        return
      }
    }

    setPreviewData({
      ...values,
      subEventId: values.eventId,
      teamName: entryType === 'individual' ? '' : values.teamName,
      teamMembers:
        entryType === 'individual'
          ? (values.teamMembers || []).slice(0, 1)
          : values.teamMembers || [],
    })
  }

  const handleFinalSubmit = async () => {
    if (!previewData || !selectedEvent) return
    setSubmitting(true)
    try {
      await submitWinnerEntry(previewData, {
        coordinatorSession,
        event: selectedEvent,
      })
      toast.success(
        'Winner Submitted',
        `${previewData.participantName} recorded as PENDING verification.`
      )
      setPreviewData(null)
      setMatchedStudent(null)
      setLookupNotFound(false)
      reset({
        eventId: previewData.eventId,
        subEventId: '',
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
      header: 'Event',
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.eventName}</p>
          {r.venue && <p className="text-xs text-slate-500">{r.venue}</p>}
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
          <div className="grid gap-5 md:grid-cols-2">
            <FormField label="Event Category" hint="Filter your assigned events">
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value)
                  setValue('eventId', '')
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
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <FormField
              label="Unique / Registration ID (Optional)"
              error={errors.registrationId?.message}
              hint="If a student has a Unique ID from Registration Database, enter it and click Get Details."
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Optional (e.g., SYN26-XXXX)"
                  className={`${inputClass} font-mono uppercase`}
                  {...register('registrationId')}
                  onBlur={handleLookupStudent}
                />
                <button
                  type="button"
                  onClick={handleLookupStudent}
                  disabled={lookingUp || !watchRegId?.trim()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-navy hover:bg-slate-100 disabled:opacity-50"
                >
                  <Search className="h-3.5 w-3.5" />
                  {lookingUp ? 'Fetching...' : 'Get Details'}
                </button>
              </div>
              {matchedStudent && (
                <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/90 p-3 text-xs text-emerald-950 space-y-1">
                  <p className="flex items-center gap-1.5 font-bold text-emerald-800">
                    <UserCheck className="h-4 w-4" />
                    Student Found: {matchedStudent.studentName || matchedStudent.participantName} (
                    {matchedStudent.uniqueId || matchedStudent.registrationId})
                  </p>
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 text-slate-700">
                    <span><strong>College:</strong> {matchedStudent.collegeName || '—'}</span>
                    <span><strong>Programme:</strong> {matchedStudent.programme || '—'}</span>
                    <span><strong>Department:</strong> {matchedStudent.department || '—'}</span>
                    <span><strong>Year:</strong> {matchedStudent.year || '—'}</span>
                    <span><strong>Event:</strong> {matchedStudent.eventName || '—'}</span>
                    <span><strong>Phone:</strong> {matchedStudent.phone || '—'}</span>
                    {matchedStudent.transactionId && (
                      <span><strong>Txn ID:</strong> {matchedStudent.transactionId}</span>
                    )}
                    {matchedStudent.teamName && (
                      <span><strong>Team:</strong> {matchedStudent.teamName}</span>
                    )}
                  </div>
                </div>
              )}
              {lookupNotFound && (
                <p className="mt-1 text-xs text-amber-700">
                  No matching Unique ID in Registration Database. You can still enter details manually.
                </p>
              )}
            </FormField>

            <FormField label="Team / Participant Name" required error={errors.participantName?.message}>
              <input
                type="text"
                placeholder="Team name (or individual name as required on certificate)"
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

          {/* Entry Type Selector: Individual vs Team */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-navy">Participation Type</p>
                <p className="text-xs text-slate-500">
                  Choose Individual (1 member) or Team (select how many members).
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
                <button
                  type="button"
                  onClick={() => handleEntryTypeChange('individual')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    entryType === 'individual'
                      ? 'bg-navy text-white shadow-xs'
                      : 'text-slate-600 hover:text-navy'
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  Individual (1 Member)
                </button>
                <button
                  type="button"
                  onClick={() => handleEntryTypeChange('team')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    entryType === 'team'
                      ? 'bg-navy text-white shadow-xs'
                      : 'text-slate-600 hover:text-navy'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Team (Multiple)
                </button>
              </div>
            </div>

            {entryType === 'team' && (
              <div className="grid gap-4 sm:grid-cols-2 border-t border-slate-200/80 pt-4">
                <FormField label="Team Name (Optional)" error={errors.teamName?.message}>
                  <input
                    type="text"
                    placeholder="e.g., Code Wizards"
                    className={inputClass}
                    {...register('teamName')}
                  />
                </FormField>

                <FormField label="Number of Team Members" hint="Select how many members are in this team">
                  <select
                    value={teamSize}
                    onChange={(e) => handleTeamSizeChange(e.target.value)}
                    className={inputClass}
                  >
                    {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                      <option key={num} value={num}>
                        {num} Members
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-royal" />
                <span className="text-sm font-semibold text-navy">
                  {entryType === 'individual'
                    ? 'Member 1 Details (Individual)'
                    : `Team Members (${fields.length}/10 max)`}
                </span>
              </div>
              {entryType === 'team' && (
                <button
                  type="button"
                  disabled={fields.length >= 10}
                  onClick={() => {
                    append({ name: '', registrationId: '' })
                    setTeamSize(Math.min(10, fields.length + 1))
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-royal hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Team Member
                </button>
              )}
            </div>

            {fields.length === 0 ? (
              <p className="text-xs text-slate-500">
                {entryType === 'individual'
                  ? 'Enter Participant / Member 1 details or look up by Unique ID above.'
                  : 'Select the number of team members above to add their details.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {fields.map((field, index) => (
                  <div key={field.id} className="flex flex-col gap-2 sm:flex-row sm:items-start">
                    <span className="inline-flex h-10 shrink-0 items-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-navy sm:w-32">
                      {entryType === 'individual' ? 'Member 1' : `Team Member ${index + 1}`}
                    </span>
                    <div className="flex-1">
                      <input
                        type="text"
                        placeholder={
                          entryType === 'individual'
                            ? 'Member 1 Full Name'
                            : `Team Member ${index + 1} Full Name`
                        }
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
                    {entryType === 'team' && fields.length > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          remove(index)
                          setTeamSize(Math.max(2, fields.length - 1))
                        }}
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-red-600 hover:bg-red-50"
                        aria-label={`Remove Team Member ${index + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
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
        <div className="saas-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-navy">
              Your Venue Submission History
            </h2>
            <p className="text-xs text-slate-600">
              Real-time status synced from Firestore. You can edit entries while they remain PENDING.
            </p>
          </div>
          {submissions.length > 0 && (
            <button
              type="button"
              onClick={() =>
                printHtmlTable({
                  title: `Coordinator Submission Sheet — ${coordinatorSession.label}`,
                  subtitle: `Authorized Events: ${authorizedEvents.map((e) => e.eventName).join(', ')}`,
                  columns: [
                    { header: 'S.No', align: 'center', accessor: (_, idx) => idx + 1 },
                    { header: 'Event', accessor: (r) => r.eventName || '—' },
                    { header: 'Participant / Team', accessor: (r) => r.participantName || '—' },
                    {
                      header: 'Team Members',
                      accessor: (r) =>
                        (r.teamMembers || []).map((m) => m.name).filter(Boolean).join(', ') || '—',
                    },
                    { header: 'Reg ID', align: 'center', accessor: (r) => r.registrationId || '—' },
                    { header: 'College', accessor: (r) => r.collegeName || '—' },
                    { header: 'Prize', align: 'center', accessor: (r) => r.prizePosition || '—' },
                    { header: 'Status', align: 'center', accessor: (r) => r.status || '—' },
                  ],
                  rows: submissions,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy shadow-xs hover:bg-slate-50"
            >
              <Printer className="h-4 w-4 text-royal" />
              Print Submission Sheet
            </button>
          )}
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

