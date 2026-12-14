import { useEffect, useMemo, useState } from 'react'
import { Download, FileSpreadsheet, History, Trophy } from 'lucide-react'
import { subscribeEvents } from '../services/eventService'
import { subscribeAllWinners } from '../services/winnerService'
import { subscribeAuditLogs } from '../services/auditService'
import { exportSummaryReportToExcel } from '../services/exportService'
import { PRIZE_POSITIONS, WINNER_STATUS } from '../utils/constants'
import { formatDateTime } from '../utils/formatters'
import { DataTable } from '../components/common/DataTable'
import { StatusBadge } from '../components/common/StatusBadge'

export function AdminReportsPage() {
  const [winners, setWinners] = useState([])
  const [events, setEvents] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [tab, setTab] = useState('events')

  useEffect(() => {
    const u1 = subscribeAllWinners(setWinners)
    const u2 = subscribeEvents(setEvents)
    const u3 = subscribeAuditLogs(setAuditLogs, undefined, 150)
    return () => {
      u1()
      u2()
      u3()
    }
  }, [])

  const eventSummary = useMemo(() => {
    return events.map((ev) => {
      const rows = winners.filter((w) => w.eventId === (ev.eventId || ev.id))
      return {
        id: ev.eventId || ev.id,
        eventName: ev.eventName,
        venue: ev.venue,
        total: rows.length,
        pending: rows.filter((r) => r.status === WINNER_STATUS.PENDING).length,
        approved: rows.filter((r) => r.status === WINNER_STATUS.APPROVED).length,
        published: rows.filter((r) => r.status === WINNER_STATUS.PUBLISHED).length,
        rejected: rows.filter((r) => r.status === WINNER_STATUS.REJECTED).length,
      }
    })
  }, [events, winners])

  const collegeSummary = useMemo(() => {
    const map = {}
    winners
      .filter((w) => w.status !== WINNER_STATUS.REJECTED)
      .forEach((w) => {
        const key = w.collegeName || 'Unknown'
        if (!map[key]) {
          map[key] = {
            id: key,
            collegeName: key,
            first: 0,
            second: 0,
            third: 0,
            other: 0,
            published: 0,
            total: 0,
          }
        }
        if (w.prizePosition === 'First Prize') map[key].first += 1
        else if (w.prizePosition === 'Second Prize') map[key].second += 1
        else if (w.prizePosition === 'Third Prize') map[key].third += 1
        else map[key].other += 1
        if (w.isPublished) map[key].published += 1
        map[key].total += 1
      })
    return Object.values(map).sort((a, b) => b.first - a.first || b.total - a.total)
  }, [winners])

  const prizeBreakdown = useMemo(() => {
    return PRIZE_POSITIONS.map((p) => {
      const rows = winners.filter((w) => w.prizePosition === p && w.status !== WINNER_STATUS.REJECTED)
      return {
        id: p,
        prize: p,
        total: rows.length,
        published: rows.filter((r) => r.isPublished).length,
        pending: rows.filter((r) => r.status === WINNER_STATUS.PENDING).length,
      }
    })
  }, [winners])

  return (
    <div className="space-y-6">
      <div className="saas-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy">
            Reports & Audit History
          </h1>
          <p className="text-sm text-slate-600">
            Comprehensive event-wise, college-wise, and administrative activity logs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportSummaryReportToExcel({ winners, events })}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
        >
          <Download className="h-4 w-4" />
          Export Full Excel Report
        </button>
      </div>

      {/* Prize Distribution Mini Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {prizeBreakdown.map((item) => (
          <div key={item.id} className="saas-card rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {item.prize}
              </span>
              <Trophy className="h-4 w-4 text-gold" />
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-navy">{item.total}</p>
            <p className="mt-1 text-xs text-slate-500">
              {item.published} published · {item.pending} pending
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="saas-card inline-flex flex-wrap gap-1 rounded-2xl p-1.5">
        {[
          { key: 'events', label: 'Event-Wise Report' },
          { key: 'colleges', label: 'College-Wise Report' },
          { key: 'submissions', label: 'Submission History' },
          { key: 'audit', label: `Admin Activity Logs (${auditLogs.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.key ? 'bg-navy text-white shadow-xs' : 'text-slate-600 hover:bg-white/70 hover:text-navy'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'events' && (
        <DataTable
          data={eventSummary}
          columns={[
            { key: 'eventName', header: 'Event', render: (r) => <span className="font-semibold text-navy">{r.eventName}</span> },
            { key: 'venue', header: 'Venue' },
            { key: 'total', header: 'Total Entries' },
            { key: 'pending', header: 'Pending' },
            { key: 'approved', header: 'Approved' },
            { key: 'published', header: 'Published', render: (r) => <span className="font-semibold text-emerald-700">{r.published}</span> },
            { key: 'rejected', header: 'Rejected', render: (r) => <span className="text-red-600">{r.rejected}</span> },
          ]}
        />
      )}

      {tab === 'colleges' && (
        <DataTable
          data={collegeSummary}
          columns={[
            { key: 'collegeName', header: 'College Name', render: (r) => <span className="font-semibold text-navy">{r.collegeName}</span> },
            { key: 'first', header: '1st Prizes' },
            { key: 'second', header: '2nd Prizes' },
            { key: 'third', header: '3rd Prizes' },
            { key: 'published', header: 'Published' },
            { key: 'total', header: 'Total Wins', render: (r) => <span className="font-bold text-royal">{r.total}</span> },
          ]}
        />
      )}

      {tab === 'submissions' && (
        <DataTable
          data={winners}
          columns={[
            { key: 'participantName', header: 'Participant', render: (r) => <span className="font-semibold text-navy">{r.participantName}</span> },
            { key: 'registrationId', header: 'Reg ID', render: (r) => <span className="font-mono text-xs">{r.registrationId}</span> },
            { key: 'eventName', header: 'Event' },
            { key: 'prizePosition', header: 'Prize' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'coordinatorName', header: 'Coordinator' },
            { key: 'submittedAt', header: 'Submitted At', render: (r) => <span className="text-xs text-slate-500">{formatDateTime(r.submittedAt)}</span> },
          ]}
        />
      )}

      {tab === 'audit' && (
        <DataTable
          data={auditLogs}
          emptyTitle="No audit logs yet"
          emptyDescription="Actions such as submissions, edits, approvals, rejections, and publications appear here."
          columns={[
            {
              key: 'action',
              header: 'Action',
              render: (r) => (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-navy">
                  <History className="h-3.5 w-3.5 text-royal" />
                  {r.action}
                </span>
              ),
            },
            { key: 'performedBy', header: 'Performed By' },
            { key: 'actorType', header: 'Role' },
            { key: 'recordId', header: 'Record ID', render: (r) => <span className="font-mono text-xs text-slate-500">{r.recordId}</span> },
            { key: 'reason', header: 'Details / Reason', render: (r) => <span className="text-xs text-slate-600">{r.reason || '—'}</span> },
            { key: 'timestamp', header: 'Timestamp', render: (r) => <span className="text-xs text-slate-500">{formatDateTime(r.timestamp)}</span> },
          ]}
        />
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500 flex items-center gap-2">
        <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0" />
        Excel export generates a multi-sheet workbook with All Winner Entries, College Summary, and Event Summary.
      </div>
    </div>
  )
}

