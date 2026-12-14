import { useEffect, useState } from 'react'
import { History, X } from 'lucide-react'
import { subscribeRecordAuditLogs } from '../../services/auditService'
import { formatDateTime } from '../../utils/formatters'
import { LoadingSpinner } from '../common/LoadingSpinner'

export function WinnerAuditModal({ open, winner, onClose }) {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!open || !winner) return () => {}
    setLoading(true)
    return subscribeRecordAuditLogs(
      winner.winnerId || winner.id,
      (rows) => {
        setLogs(rows)
        setLoading(false)
      },
      () => setLoading(false)
    )
  }, [open, winner])

  if (!open || !winner) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-royal" />
            <div>
              <h3 className="font-display text-lg font-bold text-navy">Record Audit History</h3>
              <p className="text-xs text-slate-500">
                {winner.participantName} · {winner.registrationId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          {loading ? (
            <LoadingSpinner label="Loading audit trail..." />
          ) : logs.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No audit log entries recorded for this winner yet.
            </p>
          ) : (
            <ol className="space-y-3">
              {logs.map((log) => (
                <li key={log.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-navy">{log.action}</span>
                    <span className="text-slate-500">{formatDateTime(log.timestamp)}</span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    By: <span className="font-medium text-navy">{log.performedBy}</span> ({log.actorType})
                  </p>
                  {log.reason && <p className="mt-1 text-slate-700">Reason: {log.reason}</p>}
                  {log.oldValues && (
                    <pre className="mt-2 overflow-x-auto rounded bg-white p-2 text-[11px] text-slate-600">
                      Old: {JSON.stringify(log.oldValues)}
                    </pre>
                  )}
                  {log.newValues && (
                    <pre className="mt-1 overflow-x-auto rounded bg-white p-2 text-[11px] text-slate-700">
                      New: {JSON.stringify(log.newValues)}
                    </pre>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  )
}

