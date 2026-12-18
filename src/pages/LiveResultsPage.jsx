import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Crown,
  MapPin,
  Maximize2,
  Minimize2,
  RefreshCw,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { subscribePublishedWinners } from '../services/winnerService'
import { subscribeEvents } from '../services/eventService'
import { useSettings } from '../contexts/SettingsContext'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { BrandLogo } from '../components/common/BrandLogo'
import { CampusBackdrop } from '../components/common/CampusBackdrop'
import { LoadingSpinner } from '../components/common/LoadingSpinner'
import { EmptyState } from '../components/common/EmptyState'
import { PRIZE_POSITIONS } from '../utils/constants'
import { formatPrizeRank } from '../utils/formatters'

export function LiveResultsPage() {
  const { settings } = useSettings()
  const isOnline = useOnlineStatus()
  const [winners, setWinners] = useState([])
  const [events, setEvents] = useState([])
  const [meta, setMeta] = useState({ fromCache: false })
  const [loading, setLoading] = useState(true)
  const [eventFilter, setEventFilter] = useState('')
  const [prizeFilter, setPrizeFilter] = useState('')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    setLoading(true)
    const u1 = subscribePublishedWinners(
      (rows, snapshotMeta) => {
        setWinners(rows.filter((w) => w.status === 'PUBLISHED' && w.isPublished === true))
        if (snapshotMeta) setMeta(snapshotMeta)
        setLoading(false)
      },
      () => setLoading(false)
    )
    const u2 = subscribeEvents(setEvents)
    return () => {
      u1()
      u2()
    }
  }, [refreshTick])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Ignore browser fullscreen restrictions
    }
  }

  const filtered = useMemo(() => {
    return winners.filter((w) => {
      if (eventFilter && w.eventId !== eventFilter) return false
      if (prizeFilter && w.prizePosition !== prizeFilter) return false
      return true
    })
  }, [winners, eventFilter, prizeFilter])

  const groupedEvents = useMemo(() => {
    const groups = new Map()
    filtered.forEach((w) => {
      const key = w.eventId || w.eventName
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          eventName: w.eventName,
          category: w.category || '',
          venue: w.venue,
          items: [],
        })
      }
      groups.get(key).items.push(w)
    })

    return Array.from(groups.values()).map((g) => ({
      ...g,
      items: g.items.sort(
        (a, b) => formatPrizeRank(a.prizePosition) - formatPrizeRank(b.prizePosition)
      ),
    }))
  }, [filtered])

  const prizeCardStyle = (prize) => {
    const rank = formatPrizeRank(prize)
    if (rank === 1) {
      return {
        wrapper: 'border-gold/70 bg-gradient-to-br from-[#233656] via-[#192B47] to-[#122036] shadow-lg shadow-gold/10',
        badge: 'bg-gold text-navy',
        icon: Crown,
      }
    }
    if (rank === 2) {
      return {
        wrapper: 'border-slate-300/35 bg-white/8',
        badge: 'bg-slate-200 text-navy',
        icon: Trophy,
      }
    }
    if (rank === 3) {
      return {
        wrapper: 'border-amber-500/35 bg-white/6',
        badge: 'bg-amber-200 text-amber-950',
        icon: Trophy,
      }
    }
    return {
      wrapper: 'border-white/15 bg-white/5',
      badge: 'bg-blue-200 text-navy',
      icon: Trophy,
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden text-white flex flex-col">
      <CampusBackdrop variant="dark" />

      {/* Auditorium Broadcast Header */}
      <header className="relative z-10 border-b border-white/15 bg-[#0B1424]/70 px-4 py-4 backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {!isFullscreen && (
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
              >
                <ArrowLeft className="h-4 w-4" />
                Home
              </Link>
            )}
            <BrandLogo light size="md" />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-bold tracking-wider text-emerald-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
              LIVE RESULTS
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                isOnline && !meta.fromCache
                  ? 'border-white/15 bg-white/8 text-slate-200'
                  : 'border-amber-400/30 bg-amber-500/15 text-amber-200'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5 text-emerald-400" /> : <WifiOff className="h-3.5 w-3.5 text-red-400" />}
              {isOnline ? (meta.fromCache ? 'Syncing...' : 'Real-Time Connected') : 'Offline'}
            </span>

            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
              title="Reconnect live stream"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 rounded-xl bg-royal px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-royal-dark"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen TV Mode'}
            </button>
          </div>
        </div>
      </header>

      {/* Broadcast Control Strip */}
      <div className="relative z-10 border-b border-white/15 bg-[#14233B]/60 px-4 py-3 backdrop-blur-md sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-gold" />
            <p className="text-xs font-semibold uppercase tracking-widest text-gold">
              Main Auditorium Announcement Board · {settings.collegeName}
            </p>
            <span className="hidden sm:inline-flex rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-slate-200 tabular-nums">
              {filtered.length} Published Winner(s)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              aria-label="Filter by event"
              className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white focus:outline-none"
            >
              <option value="" className="text-navy">All Events</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.eventId || ev.id} className="text-navy">
                  {ev.eventName}
                </option>
              ))}
            </select>

            <select
              value={prizeFilter}
              onChange={(e) => setPrizeFilter(e.target.value)}
              aria-label="Filter by prize"
              className="rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white focus:outline-none"
            >
              <option value="" className="text-navy">All Prizes</option>
              {PRIZE_POSITIONS.map((p) => (
                <option key={p} value={p} className="text-navy">
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Live Stage */}
      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-8">
        {loading ? (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-12">
            <LoadingSpinner label="Connecting to Auditorium Live Feed..." />
          </div>
        ) : groupedEvents.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8 text-center">
            <EmptyState
              icon={Trophy}
              title="Awaiting Official Announcements"
              description="Published winners will appear here automatically the instant they are approved and published by the Central Admin."
            />
          </div>
        ) : (
          <div className="space-y-8">
            {groupedEvents.map((group) => (
              <section
                key={group.key}
                className="saas-card-dark rounded-3xl p-6"
              >
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    {group.category && (
                      <p className="text-xs font-bold uppercase tracking-widest text-gold">
                        {group.category}
                      </p>
                    )}
                    <h2 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
                      {group.eventName}
                    </h2>
                  </div>
                  {group.venue && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-slate-200">
                      <MapPin className="h-3.5 w-3.5 text-gold" />
                      {group.venue}
                    </span>
                  )}
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  {group.items.map((w) => {
                    const style = prizeCardStyle(w.prizePosition)
                    const PrizeIcon = style.icon
                    return (
                      <div
                        key={w.id}
                        className={`rounded-2xl border p-5 transition-all ${style.wrapper}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${style.badge}`}
                          >
                            <PrizeIcon className="h-3.5 w-3.5" />
                            {w.prizePosition}
                          </span>
                          {w.isSampleData && settings.showSampleBadge !== false && (
                            <span className="rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              SAMPLE
                            </span>
                          )}
                        </div>

                        <div className="mt-4">
                          {w.teamName && (
                            <p className="text-xs font-bold uppercase tracking-wider text-gold">
                              Team {w.teamName}
                            </p>
                          )}
                          <h3 className="mt-0.5 font-display text-2xl font-bold text-white">
                            {w.participantName}
                          </h3>
                          <p className="mt-1 text-sm font-medium text-slate-200">
                            {w.collegeName}
                          </p>
                        </div>

                        {w.teamMembers && w.teamMembers.length > 0 && (
                          <div className="mt-3.5 border-t border-white/10 pt-2.5 text-xs text-slate-300">
                            <span className="inline-flex items-center gap-1 font-semibold text-slate-200">
                              <Users className="h-3.5 w-3.5 text-gold" /> Team Members:
                            </span>
                            <p className="mt-1 leading-relaxed">
                              {w.teamMembers.map((m) => m.name).join(', ')}
                            </p>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
