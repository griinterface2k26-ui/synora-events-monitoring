import { CheckCircle2, X } from 'lucide-react'
import { PrizeBadge } from '../common/StatusBadge'

export function SubmissionPreviewModal({
  open,
  data,
  event,
  subEvent,
  loading,
  onConfirm,
  onCancel,
}) {
  if (!open || !data) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="font-display text-lg font-bold text-navy">
              Confirm Winner Submission
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Please verify participant spelling and registration ID before submitting to Admin Verification.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
            <dt className="text-xs font-medium text-slate-500">Event</dt>
            <dd className="mt-0.5 font-semibold text-navy">{event?.eventName}</dd>
          </div>
          {subEvent?.subEventName && subEvent.subEventName !== event?.eventName && (
            <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">Sub-Event</dt>
              <dd className="mt-0.5 font-semibold text-navy">{subEvent.subEventName}</dd>
            </div>
          )}
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Team / Participant Name</dt>
            <dd className="mt-0.5 font-semibold text-navy">{data.participantName}</dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Registration ID</dt>
            <dd className="mt-0.5 font-mono font-semibold text-navy uppercase">
              {data.registrationId || '—'}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
            <dt className="text-xs font-medium text-slate-500">College Name</dt>
            <dd className="mt-0.5 font-semibold text-navy">{data.collegeName}</dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Prize Position</dt>
            <dd className="mt-1">
              <PrizeBadge prize={data.prizePosition} />
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs font-medium text-slate-500">Submitted By</dt>
            <dd className="mt-0.5 font-medium text-navy">{data.coordinatorName}</dd>
          </div>
          {(data.teamName || (data.teamMembers && data.teamMembers.length > 0)) && (
            <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">Team Details</dt>
              <dd className="mt-1 text-navy">
                {data.teamName && <p className="font-semibold">Team: {data.teamName}</p>}
                {data.teamMembers?.length > 0 && (
                  <ol className="mt-1 list-decimal pl-5 text-xs text-slate-700 space-y-0.5">
                    {data.teamMembers.map((m, i) => (
                      <li key={i}>
                        Team Member {i + 1}: {m.name} {m.registrationId ? `(${m.registrationId})` : ''}
                      </li>
                    ))}
                  </ol>
                )}
              </dd>
            </div>
          )}
          {data.remarks && (
            <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">Remarks</dt>
              <dd className="mt-0.5 text-xs text-slate-700">{data.remarks}</dd>
            </div>
          )}
        </dl>

        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          Status will be recorded as <strong>PENDING</strong> until verified and published by the Central Admin.
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Back to Edit
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-royal px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-royal-dark disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {loading ? 'Submitting...' : 'Submit Winner Entry'}
          </button>
        </div>
      </div>
    </div>
  )
}

