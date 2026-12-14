import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardEdit,
  Layers,
  MapPin,
  Radio,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { useSettings } from '../contexts/SettingsContext'
import { subscribeEvents, subscribeSubEvents } from '../services/eventService'
import { subscribePublishedWinners } from '../services/winnerService'
import { formatDateOnly } from '../utils/formatters'
import { EmptyState } from '../components/common/EmptyState'
import { LoadingSpinner } from '../components/common/LoadingSpinner'

export function HomePage() {
  const { settings } = useSettings()
  const [events, setEvents] = useState([])
  const [subEvents, setSubEvents] = useState([])
  const [publishedWinners, setPublishedWinners] = useState([])
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubEvents = subscribeEvents(
      (rows) => {
        setEvents(rows.filter((e) => e.isActive !== false))
        setLoading(false)
      },
      () => setLoading(false)
    )
    const unsubSubs = subscribeSubEvents((rows) => {
      setSubEvents(rows.filter((s) => s.isActive !== false))
    })
    const unsubWinners = subscribePublishedWinners((rows) => {
      setPublishedWinners(rows.filter((w) => w.status === 'PUBLISHED' && w.isPublished === true))
    })

    return () => {
      unsubEvents()
      unsubSubs()
      unsubWinners()
    }
  }, [])

  const venueCount = new Set(events.map((e) => e.venue).filter(Boolean)).size

  const categories = useMemo(() => {
    const unique = Array.from(new Set(events.map((e) => e.category).filter(Boolean)))
    return ['ALL', ...unique]
  }, [events])

  const visibleEvents = useMemo(() => {
    if (categoryFilter === 'ALL') return events
    return events.filter((e) => e.category === categoryFilter)
  }, [events, categoryFilter])

  return (
    <div className="space-y-12 pb-20">
      {/* Floating Frosted Glass Bento Hero so the Campus Building Shines All Around */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="saas-card-dark relative overflow-hidden rounded-3xl p-7 text-white sm:p-10 lg:p-12">
          <div className="hero-dot-grid pointer-events-none absolute inset-0 opacity-40" />
          <div className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-royal/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-8 h-64 w-64 rounded-full bg-rose-accent/20 blur-3xl" />

          <div className="relative grid gap-10 lg:grid-cols-12 lg:items-center">
            {/* Left Editorial Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-gold backdrop-blur-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{settings.eventStatus || 'LIVE'} · Centralized Meet Platform</span>
              </div>

              <div>
                <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.3em] text-gold">
                  <span className="h-2 w-2 rounded-full bg-rose-accent" />
                  SYNORA
                </p>
                <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
                  {settings.eventTitle || 'Inter-College Meet 2026'}
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
                  Official real-time winner management hub for{' '}
                  <span className="font-semibold text-white">{settings.collegeName}</span>.
                  Submit once from any venue, verify centrally, and broadcast simultaneously
                  to the Main Auditorium and Certificate Desk.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 border border-white/15">
                  <Calendar className="h-4 w-4 text-gold" />
                  {formatDateOnly(settings.eventDate)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 border border-white/15">
                  <MapPin className="h-4 w-4 text-rose-300" />
                  {venueCount || 0} Active Venues
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 border border-white/15">
                  <Layers className="h-4 w-4 text-indigo-300" />
                  {subEvents.length} Competition Rounds
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to="/live"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-royal to-indigo-500 px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:brightness-110"
                >
                  <Radio className="h-4 w-4" />
                  Live Results
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/entry"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-gold px-5 py-3 text-sm font-bold text-navy shadow-md transition hover:brightness-105"
                >
                  <ClipboardEdit className="h-4 w-4" />
                  Coordinator Entry
                </Link>
                <Link
                  to="/certificates"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
                >
                  <Award className="h-4 w-4 text-gold" />
                  Certificates
                </Link>
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-5 py-3 text-sm font-semibold text-white transition hover:bg-rose-500/25"
                >
                  <ShieldCheck className="h-4 w-4 text-rose-300" />
                  Admin Login
                </Link>
              </div>

              {/* 3-Step Pipeline Strip */}
              <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-3">
                {[
                  { step: '01', title: 'Venue Entry', desc: 'Secured by event code' },
                  { step: '02', title: 'Admin Verify', desc: 'Audit-logged approval' },
                  { step: '03', title: 'Live Broadcast', desc: 'Auditorium & Excel export' },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="rounded-xl border border-white/15 bg-white/8 px-3.5 py-2.5 backdrop-blur-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-gold">{item.step}</span>
                      <span className="text-xs font-semibold text-white">{item.title}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-300">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Bento Telemetry Card */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-white/20 bg-slate-900/55 p-5 shadow-2xl backdrop-blur-md space-y-4">
                <div className="flex items-center justify-between border-b border-white/15 pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-gold" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-100">
                      SYNORA Live Telemetry
                    </span>
                  </div>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 border border-emerald-400/30">
                    Real-Time Sync
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-indigo-400/30 bg-indigo-500/15 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-200">
                      Total Events
                    </p>
                    <p className="mt-1.5 font-display text-3xl font-extrabold text-white tabular-nums">
                      {events.length}
                    </p>
                    <p className="mt-1 text-xs text-slate-300">{venueCount} venues active</p>
                  </div>

                  <div className="rounded-2xl border border-gold/40 bg-amber-500/15 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-gold">
                      Published Winners
                    </p>
                    <p className="mt-1.5 font-display text-3xl font-extrabold text-white tabular-nums">
                      {publishedWinners.length}
                    </p>
                    <p className="mt-1 text-xs text-slate-200">Verified & live</p>
                  </div>
                </div>

                {/* Live Feed Preview inside Bento Card */}
                <div className="rounded-2xl border border-white/15 bg-slate-950/45 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-100">Latest Published Results</p>
                    <Link to="/live" className="text-[11px] font-semibold text-gold hover:underline">
                      Open TV Board →
                    </Link>
                  </div>

                  {publishedWinners.length === 0 ? (
                    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3 text-xs text-slate-200">
                      <Trophy className="h-4 w-4 text-gold shrink-0" />
                      <span>Announcements will stream here as soon as results are published.</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {publishedWinners.slice(0, 3).map((w) => (
                        <div
                          key={w.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/8 px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-white">
                              {w.participantName}
                            </p>
                            <p className="truncate text-[11px] text-slate-300">
                              {w.eventName} · {w.collegeName}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-md bg-gold px-2 py-0.5 text-[10px] font-bold text-navy">
                            {w.prizePosition}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-xl bg-white/8 px-3.5 py-2.5 text-xs text-slate-200">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    Enter Once → Store Once → Display Everywhere
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Competition Events & Venues Bento Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="saas-card mb-6 flex flex-col gap-4 rounded-2xl p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-royal">
              SYNORA Schedule
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-navy sm:text-3xl">
              Competition Events & Venues
            </h2>
            <p className="mt-1 text-sm text-slate-700">
              Browse active events, sub-events, and venue assignments for {settings.eventTitle}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  categoryFilter === cat
                    ? 'bg-gradient-to-r from-navy to-royal text-white shadow-xs'
                    : 'border border-white/70 bg-white/75 text-slate-700 hover:bg-white hover:text-navy'
                }`}
              >
                {cat === 'ALL' ? `All Events (${events.length})` : cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading event schedule..." />
        ) : visibleEvents.length === 0 ? (
          <EmptyState
            title="No events published yet"
            description="Administrators can configure events or load the Inter-College Meet 2026 event catalog from the Admin Dashboard."
            action={
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white"
              >
                <ShieldCheck className="h-4 w-4" />
                Sign in as Admin
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleEvents.map((evt) => {
              const evtSubs = subEvents.filter((s) => s.eventId === (evt.eventId || evt.id))
              const evtPublished = publishedWinners.filter(
                (w) => w.eventId === (evt.eventId || evt.id)
              ).length
              const isTech = (evt.category || '').toLowerCase().includes('non-technical') === false
              return (
                <div
                  key={evt.id}
                  className="saas-card group relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-royal/50"
                >
                  <div
                    className={`absolute inset-x-0 top-0 h-1 ${
                      isTech
                        ? 'bg-gradient-to-r from-royal to-indigo-400'
                        : 'bg-gradient-to-r from-rose-500 to-amber-400'
                    }`}
                  />
                  <div>
                    <div className="flex items-start justify-between gap-2 pt-1">
                      <span
                        className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                          isTech
                            ? 'border-indigo-200 bg-indigo-50/90 text-royal'
                            : 'border-rose-200 bg-rose-50/90 text-rose-700'
                        }`}
                      >
                        {evt.category}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900/6 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        <MapPin className="h-3.5 w-3.5 text-rose-600" />
                        {evt.venue}
                      </span>
                    </div>

                    <h3 className="mt-3.5 font-display text-lg font-bold text-navy transition-colors group-hover:text-royal">
                      {evt.eventCode ? `${evt.eventCode} · ${evt.eventName}` : evt.eventName}
                    </h3>
                    {evt.inchargeName && (
                      <p className="mt-1 text-xs font-semibold text-slate-600">
                        Event Incharge: <span className="text-navy">{evt.inchargeName}</span>
                        {evt.inchargeContact ? ` · ${evt.inchargeContact}` : ''}
                      </p>
                    )}
                    {evt.description && (
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-700 line-clamp-3">
                        {evt.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 space-y-3 border-t border-slate-200/70 pt-3.5">
                    {evtSubs.length > 0 && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Rounds / Categories
                        </p>
                        <ul className="mt-1.5 space-y-1.5">
                          {evtSubs.map((sub) => (
                            <li
                              key={sub.id}
                              className="flex items-center justify-between rounded-lg border border-white/60 bg-white/55 px-2.5 py-1.5 text-xs text-slate-800"
                            >
                              <span className="truncate font-medium">{sub.subEventName}</span>
                              {sub.isTeamEvent && (
                                <span className="ml-2 shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-royal border border-indigo-200/60">
                                  Team
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-600">
                        {evtPublished > 0 ? (
                          <span className="font-semibold text-emerald-700">
                            {evtPublished} winner(s) published
                          </span>
                        ) : (
                          'Results awaiting announcement'
                        )}
                      </span>
                      {evtPublished > 0 && (
                        <Link to="/live" className="font-semibold text-royal hover:underline">
                          View →
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
