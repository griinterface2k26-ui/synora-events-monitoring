import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  CalendarRange,
  CheckCircle2,
  Clock,
  Database,
  MapPin,
  Radio,
  Sparkles,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react'
import { subscribeEvents } from '../services/eventService'
import { subscribeParticipants } from '../services/participantService'
import { subscribeAllWinners } from '../services/winnerService'
import { seedOfficialMeetEvents } from '../services/seedService'
import { PRIZE_POSITIONS, WINNER_STATUS } from '../utils/constants'
import { formatDateTime } from '../utils/formatters'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { DashboardCard } from '../components/common/DashboardCard'
import { PrizeBadge, StatusBadge } from '../components/common/StatusBadge'
import { SearchFilterBar } from '../components/common/SearchFilterBar'
import { DataTable } from '../components/common/DataTable'

export function AdminDashboardPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [events, setEvents] = useState([])
  const [participants, setParticipants] = useState([])
  const [winners, setWinners] = useState([])
  const [loading, setLoading] = useState(true)
  const [seeding, setSeeding] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [eventFilter, setEventFilter] = useState('')

  useEffect(() => {
    const u1 = subscribeEvents(setEvents)
    const u2 = subscribeParticipants(setParticipants)
    const u3 = subscribeAllWinners(
      (rows) => {
        setWinners(rows)
        setLoading(false)
      },
      () => setLoading(false)
    )
    return () => {
      u1()
      u2()
      u3()
    }
  }, [])

  const stats = useMemo(() => {
    const pending = winners.filter((w) => w.status === WINNER_STATUS.PENDING).length
    const approved = winners.filter((w) => w.status === WINNER_STATUS.APPROVED).length
    const published = winners.filter((w) => w.status === WINNER_STATUS.PUBLISHED).length
    const rejected = winners.filter((w) => w.status === WINNER_STATUS.REJECTED).length
    return { pending, approved, published, rejected }
  }, [winners])

  const filteredRecent = useMemo(() => {
    const q = search.trim().toLowerCase()
    return winners
      .filter((w) => {
        if (statusFilter && w.status !== statusFilter) return false
        if (eventFilter && w.eventId !== eventFilter) return false
        if (!q) return true
        return (
          w.participantName?.toLowerCase().includes(q) ||
          w.registrationId?.toLowerCase().includes(q) ||
          w.collegeName?.toLowerCase().includes(q) ||
          w.eventName?.toLowerCase().includes(q)
        )
      })
      .slice(0, 15)
  }, [winners, search, statusFilter, eventFilter])

  const prizeDistribution = useMemo(() => {
    const active = winners.filter((w) => w.status !== WINNER_STATUS.REJECTED)
    return PRIZE_POSITIONS.map((prize) => ({
      prize,
      count: active.filter((w) => w.prizePosition === prize).length,
    }))
  }, [winners])

  const eventStats = useMemo(() => {
    return events.map((ev) => {
      const id = ev.eventId || ev.id
      const rows = winners.filter((w) => w.eventId === id)
      return {
        id,
        name: ev.eventName,
        venue: ev.venue,
        total: rows.length,
        pending: rows.filter((w) => w.status === WINNER_STATUS.PENDING).length,
        published: rows.filter((w) => w.status === WINNER_STATUS.PUBLISHED).length,
      }
    })
  }, [events, winners])

  const handleLoadOfficialEvents = async () => {
    setSeeding(true)
    try {
      await seedOfficialMeetEvents(user?.email)
      toast.success('Events Loaded', 'All 9 Inter-College Meet 2026 events and sub-events are ready.')
    } catch (err) {
      toast.error('Failed to Load Events', err?.message || 'Permission or network error.')
    } finally {
      setSeeding(false)
    }
  }

  const columns = [
    {
      key: 'participant',
      header: 'Participant',
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.participantName}</p>
          <p className="text-xs font-mono text-slate-500">{r.registrationId}</p>
        </div>
      ),
    },
    {
      key: 'event',
      header: 'Event',
      render: (r) => (
        <div>
          <p className="font-medium text-navy">{r.eventName}</p>
          {r.venue && <p className="text-xs text-slate-500">{r.venue}</p>}
        </div>
      ),
    },
    { key: 'collegeName', header: 'College' },
    {
      key: 'prize',
      header: 'Prize',
      render: (r) => <PrizeBadge prize={r.prizePosition} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      render: (r) => <span className="text-xs text-slate-500">{formatDateTime(r.submittedAt)}</span>,
    },
  ]

  return (
    <div className="space-y-8">
      <div className="saas-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy">Admin Dashboard</h1>
          <p className="text-sm text-slate-600">
            Real-time overview of events, submissions, verifications, and live publications.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {events.length === 0 && (
            <button
              type="button"
              onClick={handleLoadOfficialEvents}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-navy shadow-xs hover:bg-[#c59c45] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {seeding ? 'Loading Events...' : 'Load Official Meet 2026 Events'}
            </button>
          )}
          <Link
            to="/admin/registration-db"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
          >
            <Database className="h-4 w-4 text-royal" />
            Registration Database
          </Link>
          <Link
            to="/admin/winners"
            className="inline-flex items-center gap-2 rounded-xl bg-royal px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-royal-dark"
          >
            <CheckCircle2 className="h-4 w-4" />
            Verify Winners ({stats.pending})
          </Link>
          <Link
            to="/live"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
          >
            <Radio className="h-4 w-4 text-royal" />
            Live Display
          </Link>
        </div>
      </div>

      {/* 8 KPI Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard title="Total Events" value={events.length} icon={CalendarRange} tone="navy" />
        <DashboardCard
          title="Active Venues"
          value={new Set(events.map((e) => e.venue).filter(Boolean)).size}
          icon={MapPin}
          tone="blue"
        />
        <DashboardCard title="Total Participants" value={participants.length} icon={Users} tone="navy" />
        <DashboardCard title="Total Winner Entries" value={winners.length} icon={Trophy} tone="gold" />
        <DashboardCard title="Pending Verification" value={stats.pending} icon={Clock} tone="orange" />
        <DashboardCard title="Approved Winners" value={stats.approved} icon={CheckCircle2} tone="blue" />
        <DashboardCard title="Published Winners" value={stats.published} icon={Award} tone="green" />
        <DashboardCard title="Rejected Entries" value={stats.rejected} icon={XCircle} tone="red" />
      </div>

      {/* Event-wise Stats & Prize Distribution */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="saas-card lg:col-span-2 rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-navy">Event-Wise Statistics</h2>
            <Link to="/admin/events" className="text-xs font-semibold text-royal hover:underline">
              Manage Events
            </Link>
          </div>
          {eventStats.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No events configured yet.</p>
          ) : (
            <div className="space-y-3">
              {eventStats.map((es) => (
                <div
                  key={es.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-navy">{es.name}</p>
                    <p className="text-xs text-slate-500">{es.venue}</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <span className="rounded-lg bg-white px-2.5 py-1 text-slate-700 border border-slate-200">
                      Total: {es.total}
                    </span>
                    <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-700">
                      Pending: {es.pending}
                    </span>
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
                      Published: {es.published}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="saas-card rounded-2xl p-5">
          <h2 className="mb-4 font-display text-base font-bold text-navy">Prize Distribution</h2>
          <div className="space-y-4">
            {prizeDistribution.map((item) => {
              const max = Math.max(1, ...prizeDistribution.map((p) => p.count))
              const pct = Math.round((item.count / max) * 100)
              return (
                <div key={item.prize} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-navy">{item.prize}</span>
                    <span className="text-slate-600">{item.count}</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-royal transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Recent Submissions */}
      <div className="space-y-4">
        <div className="saas-card rounded-2xl px-5 py-3.5">
          <h2 className="font-display text-lg font-bold text-navy">Recent Submissions</h2>
        </div>
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by participant, Reg ID, college, or event..."
          filters={[
            {
              key: 'status',
              label: 'Status',
              value: statusFilter,
              onChange: setStatusFilter,
              options: Object.values(WINNER_STATUS).map((s) => ({ value: s, label: s })),
            },
            {
              key: 'event',
              label: 'Event',
              value: eventFilter,
              onChange: setEventFilter,
              options: events.map((e) => ({ value: e.eventId || e.id, label: e.eventName })),
            },
          ]}
        />

        <DataTable
          columns={columns}
          data={filteredRecent}
          loading={loading}
          emptyTitle="No recent submissions"
          emptyDescription="Coordinator submissions will stream here in real time."
        />
      </div>
    </div>
  )
}

