import { X } from 'lucide-react'
import { PrizeBadge, StatusBadge } from '../common/StatusBadge'
import { formatDateTime } from '../../utils/formatters'

export function WinnerDetailsModal({ open, winner, onClose }) {
  if (!open || !winner) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge status={winner.status} />
              {winner.isSampleData && (
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  SAMPLE DATA
                </span>
              )}
            </div>
            <h3 className="mt-2 font-display text-lg font-bold text-navy">
              {winner.participantName}
            </h3>
            <p className="text-xs font-mono text-slate-500">{winner.registrationId}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs text-slate-500">Event</dt>
            <dd className="mt-0.5 font-semibold text-navy">{winner.eventName}</dd>
          </div>
          {winner.subEventName && winner.subEventName !== winner.eventName && (
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="text-xs text-slate-500">Sub-Event</dt>
              <dd className="mt-0.5 font-semibold text-navy">{winner.subEventName}</dd>
            </div>
          )}
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs text-slate-500">College</dt>
            <dd className="mt-0.5 font-semibold text-navy">{winner.collegeName}</dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs text-slate-500">Prize Position</dt>
            <dd className="mt-1">
              <PrizeBadge prize={winner.prizePosition} />
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs text-slate-500">Submitted By</dt>
            <dd className="mt-0.5 font-medium text-navy">{winner.coordinatorName || '—'}</dd>
            {winner.coordinatorId && (
              <dd className="mt-0.5 font-mono text-[11px] text-slate-500">
                ID: {winner.coordinatorId}
              </dd>
            )}
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs text-slate-500">Submitted At</dt>
            <dd className="mt-0.5 text-xs text-slate-700">{formatDateTime(winner.submittedAt)}</dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs text-slate-500">Verified At</dt>
            <dd className="mt-0.5 text-xs text-slate-700">{formatDateTime(winner.verifiedAt)}</dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-xs text-slate-500">Published At</dt>
            <dd className="mt-0.5 text-xs text-slate-700">{formatDateTime(winner.publishedAt)}</dd>
          </div>

          {(winner.teamName || winner.teamMembers?.length > 0) && (
            <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
              <dt className="text-xs text-slate-500">Team Information</dt>
              <dd className="mt-1 text-navy">
                {winner.teamName && <p className="font-semibold">Team: {winner.teamName}</p>}
                {winner.teamMembers?.length > 0 && (
                  <ul className="mt-1 list-disc pl-5 text-xs text-slate-700">
                    {winner.teamMembers.map((m, i) => (
                      <li key={i}>
                        {m.name} {m.registrationId ? `(${m.registrationId})` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </dd>
            </div>
          )}

          {winner.remarks && (
            <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
              <dt className="text-xs text-slate-500">Coordinator Remarks</dt>
              <dd className="mt-0.5 text-xs text-slate-700">{winner.remarks}</dd>
            </div>
          )}

          {winner.rejectionReason && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 sm:col-span-2">
              <dt className="text-xs font-semibold text-red-700">Rejection Reason</dt>
              <dd className="mt-0.5 text-xs text-red-700">{winner.rejectionReason}</dd>
            </div>
          )}
        </dl>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-navy px-5 py-2 text-sm font-semibold text-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
