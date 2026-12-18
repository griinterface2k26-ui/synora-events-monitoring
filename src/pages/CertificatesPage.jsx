import { useEffect, useMemo, useState } from 'react'
import { Award, Download, Printer, ShieldCheck } from 'lucide-react'
import { subscribePublishedWinners } from '../services/winnerService'
import { subscribeEvents } from '../services/eventService'
import { exportWinnersToExcel } from '../services/exportService'
import { PRIZE_POSITIONS } from '../utils/constants'
import { useSettings } from '../contexts/SettingsContext'
import { SearchFilterBar } from '../components/common/SearchFilterBar'
import { DataTable } from '../components/common/DataTable'
import { PrizeBadge } from '../components/common/StatusBadge'

export function CertificatesPage() {
  const { settings } = useSettings()
  const [winners, setWinners] = useState([])
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [eventFilter, setEventFilter] = useState('')
  const [prizeFilter, setPrizeFilter] = useState('')
  const [collegeFilter, setCollegeFilter] = useState('')

  useEffect(() => {
    const u1 = subscribePublishedWinners(
      (rows) => {
        setWinners(rows.filter((w) => w.status === 'PUBLISHED' && w.isPublished === true))
        setLoading(false)
      },
      () => setLoading(false)
    )
    const u2 = subscribeEvents(setEvents)
    return () => {
      u1()
      u2()
    }
  }, [])

  const collegeOptions = useMemo(() => {
    const unique = Array.from(new Set(winners.map((w) => w.collegeName).filter(Boolean))).sort()
    return unique.map((c) => ({ value: c, label: c }))
  }, [winners])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return winners.filter((w) => {
      if (eventFilter && w.eventId !== eventFilter) return false
      if (prizeFilter && w.prizePosition !== prizeFilter) return false
      if (collegeFilter && w.collegeName !== collegeFilter) return false
      if (!q) return true
      return (
        w.participantName?.toLowerCase().includes(q) ||
        w.registrationId?.toLowerCase().includes(q) ||
        w.collegeName?.toLowerCase().includes(q) ||
        w.teamMembers?.some((m) => m.name?.toLowerCase().includes(q))
      )
    })
  }, [winners, search, eventFilter, prizeFilter, collegeFilter])

  const columns = [
    {
      key: 'sno',
      header: 'S.No',
      render: (_r, idx) => <span className="font-mono text-xs text-slate-500 tabular-nums">{idx + 1}</span>,
    },
    {
      key: 'registrationId',
      header: 'Registration ID',
      render: (r) => (
        <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-navy">
          {r.registrationId || '—'}
        </span>
      ),
    },
    {
      key: 'participantName',
      header: 'Team / Verified Certificate Name',
      render: (r) => (
        <div>
          <p className="font-bold text-navy tracking-wide">{r.participantName}</p>
          {r.teamName && <p className="text-xs text-royal font-medium">Team: {r.teamName}</p>}
          {r.teamMembers?.length > 0 && (
            <p className="mt-0.5 text-xs text-slate-600">
              Members: {r.teamMembers.map((m, i) => `${i + 1}. ${m.name}`).join(', ')}
            </p>
          )}
        </div>
      ),
    },
    { key: 'collegeName', header: 'College Name' },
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
      key: 'prizePosition',
      header: 'Prize Position',
      render: (r) => <PrizeBadge prize={r.prizePosition} />,
    },
  ]

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="saas-card flex flex-col gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between no-print">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Read-Only Verified & Published Register
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-navy">
            Certificate Preparation Desk
          </h1>
          <p className="text-sm text-slate-600">
            {settings.eventTitle} ·{' '}
            <span className="font-semibold text-navy tabular-nums">{filtered.length}</span>{' '}
            verified certificate record(s) ready for printing.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-navy shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            Print Table
          </button>
          <button
            type="button"
            onClick={() =>
              exportWinnersToExcel(filtered, 'SYNORA_Certificates_Verified.xlsx', 'Certificates')
            }
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export Excel (.xlsx)
          </button>
        </div>
      </div>

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by participant name, Reg ID, or college..."
        filters={[
          {
            key: 'event',
            label: 'Event',
            value: eventFilter,
            onChange: setEventFilter,
            options: events.map((e) => ({ value: e.eventId || e.id, label: e.eventName })),
          },
          {
            key: 'college',
            label: 'College',
            value: collegeFilter,
            onChange: setCollegeFilter,
            options: collegeOptions,
          },
          {
            key: 'prize',
            label: 'Prize',
            value: prizeFilter,
            onChange: setPrizeFilter,
            options: PRIZE_POSITIONS.map((p) => ({ value: p, label: p })),
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        emptyTitle="No published certificates available yet"
        emptyDescription="Verified winners will appear here automatically once published by the Central Admin."
      />

      <div className="hidden print:block pt-4 text-xs text-slate-600">
        Generated from SYNORA ({settings.eventTitle}) · Verified Certificate Register
      </div>

      <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs no-print">
        <Award className="h-4 w-4 text-gold shrink-0" />
        Only PUBLISHED winner records are displayed here to eliminate certificate spelling mistakes and unauthorized printing.
      </div>
    </div>
  )
}
