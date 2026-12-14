import { useEffect, useState } from 'react'
import {
  Copy,
  Edit3,
  KeyRound,
  Layers,
  MapPin,
  Plus,
  Power,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  deleteEventSafely,
  deleteSubEventSafely,
  saveEvent,
  saveSubEvent,
  subscribeEvents,
  subscribeSubEvents,
  toggleEventActive,
} from '../services/eventService'
import {
  deleteCoordinator,
  saveCoordinator,
  subscribeCoordinators,
  toggleCoordinatorActive,
} from '../services/coordinatorService'
import { seedOfficialMeetEvents } from '../services/seedService'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { EventFormModal } from '../components/admin/EventFormModal'
import { SubEventFormModal } from '../components/admin/SubEventFormModal'
import { CoordinatorFormModal } from '../components/admin/CoordinatorFormModal'
import { ConfirmModal } from '../components/common/ConfirmModal'
import { EmptyState } from '../components/common/EmptyState'

export function AdminEventsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState('events')
  const [events, setEvents] = useState([])
  const [subEvents, setSubEvents] = useState([])
  const [coordinators, setCoordinators] = useState([])

  const [eventModal, setEventModal] = useState({ open: false, item: null })
  const [subModal, setSubModal] = useState({ open: false, item: null })
  const [coordModal, setCoordModal] = useState({ open: false, item: null })
  const [revealedCode, setRevealedCode] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null) // { kind: 'event'|'sub'|'coord', item }
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const u1 = subscribeEvents(setEvents)
    const u2 = subscribeSubEvents(setSubEvents)
    const u3 = subscribeCoordinators(setCoordinators)
    return () => {
      u1()
      u2()
      u3()
    }
  }, [])

  const handleSaveEvent = async (values) => {
    setBusy(true)
    try {
      await saveEvent(values, user?.email, eventModal.item?.eventId || eventModal.item?.id || null)
      toast.success('Event Saved', `${values.eventName} updated in Firestore.`)
      setEventModal({ open: false, item: null })
    } catch (err) {
      toast.error('Save Failed', err?.message || 'Unable to save event.')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveSubEvent = async (values) => {
    setBusy(true)
    try {
      await saveSubEvent(
        values,
        user?.email,
        subModal.item?.subEventId || subModal.item?.id || null
      )
      toast.success('Sub-Event Saved', `${values.subEventName} saved.`)
      setSubModal({ open: false, item: null })
    } catch (err) {
      toast.error('Save Failed', err?.message || 'Unable to save sub-event.')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveCoordinator = async (values) => {
    setBusy(true)
    try {
      const res = await saveCoordinator(values, user?.email, coordModal.item)
      toast.success('Coordinator Saved', `${values.label} access configuration updated.`)
      setCoordModal({ open: false, item: null })
      if (res.plainAccessCode) {
        setRevealedCode({ label: values.label, code: res.plainAccessCode })
      }
    } catch (err) {
      toast.error('Save Failed', err?.message || 'Unable to save coordinator.')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteConfirmed = async () => {
    if (!deleteTarget) return
    setBusy(true)
    try {
      if (deleteTarget.kind === 'event') {
        await deleteEventSafely(deleteTarget.item.eventId || deleteTarget.item.id, user?.email)
        toast.info('Event Deleted', `${deleteTarget.item.eventName} removed.`)
      } else if (deleteTarget.kind === 'sub') {
        await deleteSubEventSafely(
          deleteTarget.item.subEventId || deleteTarget.item.id,
          user?.email
        )
        toast.info('Sub-Event Deleted', `${deleteTarget.item.subEventName} removed.`)
      } else if (deleteTarget.kind === 'coord') {
        await deleteCoordinator(deleteTarget.item, user?.email)
        toast.info('Coordinator Deleted', `${deleteTarget.item.label} access revoked.`)
      }
      setDeleteTarget(null)
    } catch (err) {
      toast.error('Delete Blocked', err?.message || 'Unable to delete record.')
    } finally {
      setBusy(false)
    }
  }

  const handleSeedOfficial = async () => {
    setBusy(true)
    try {
      await seedOfficialMeetEvents(user?.email)
      toast.success('Catalog Imported', 'All 9 Inter-College Meet 2026 events loaded.')
    } catch (err) {
      toast.error('Import Failed', err?.message || 'Could not import catalog.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="saas-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy">
            Events, Sub-Events & Coordinator Access
          </h1>
          <p className="text-sm text-slate-600">
            Configure competition events, venues, prize slots, and hashed coordinator access codes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSeedOfficial}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl border border-gold bg-gold-light px-3.5 py-2 text-xs font-semibold text-navy hover:bg-gold/30"
          >
            <Sparkles className="h-4 w-4" />
            Import Meet 2026 Catalog
          </button>
          {tab === 'events' && (
            <button
              type="button"
              onClick={() => setEventModal({ open: true, item: null })}
              className="inline-flex items-center gap-2 rounded-xl bg-royal px-4 py-2 text-sm font-semibold text-white hover:bg-royal-dark"
            >
              <Plus className="h-4 w-4" /> New Event
            </button>
          )}
          {tab === 'subEvents' && (
            <button
              type="button"
              onClick={() => setSubModal({ open: true, item: null })}
              disabled={events.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-royal px-4 py-2 text-sm font-semibold text-white hover:bg-royal-dark disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> New Sub-Event
            </button>
          )}
          {tab === 'coordinators' && (
            <button
              type="button"
              onClick={() => setCoordModal({ open: true, item: null })}
              disabled={events.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-royal px-4 py-2 text-sm font-semibold text-white hover:bg-royal-dark disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> New Access Code
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="saas-card inline-flex flex-wrap gap-1 rounded-2xl p-1.5">
        {[
          { key: 'events', label: `Events (${events.length})` },
          { key: 'subEvents', label: `Sub-Events (${subEvents.length})` },
          { key: 'coordinators', label: `Coordinator Codes (${coordinators.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.key
                ? 'bg-navy text-white shadow-xs'
                : 'text-slate-600 hover:bg-white/70 hover:text-navy'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Events Tab */}
      {tab === 'events' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {events.length === 0 ? (
            <div className="md:col-span-2 lg:col-span-3">
              <EmptyState
                title="No events created yet"
                description="Create custom events or import the official Inter-College Meet 2026 schedule."
              />
            </div>
          ) : (
            events.map((ev) => {
              const subsCount = subEvents.filter((s) => s.eventId === (ev.eventId || ev.id)).length
              return (
                <div
                  key={ev.id}
                  className="saas-card flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-royal">
                        {ev.category}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          ev.isActive !== false
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {ev.isActive !== false ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-base font-bold text-navy">{ev.eventName}</h3>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 text-gold" /> {ev.venue} · {subsCount} sub-event(s)
                    </p>
                    {ev.description && (
                      <p className="mt-2 text-xs text-slate-600 line-clamp-2">{ev.description}</p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => toggleEventActive(ev, user?.email)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-navy"
                    >
                      <Power className="h-3.5 w-3.5" />
                      {ev.isActive !== false ? 'Deactivate' : 'Activate'}
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEventModal({ open: true, item: ev })}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                        title="Edit Event"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ kind: 'event', item: ev })}
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        title="Delete Event"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Sub-Events Tab */}
      {tab === 'subEvents' && (
        <div className="grid gap-4 md:grid-cols-2">
          {subEvents.length === 0 ? (
            <div className="md:col-span-2">
              <EmptyState
                icon={Layers}
                title="No sub-events configured"
                description="Add sub-events or competition levels under each main event."
              />
            </div>
          ) : (
            subEvents.map((sub) => {
              const parent = events.find((e) => (e.eventId || e.id) === sub.eventId)
              return (
                <div
                  key={sub.id}
                  className="saas-card flex items-start justify-between rounded-2xl p-5"
                >
                  <div>
                    <p className="text-xs font-semibold text-royal">
                      {parent?.eventName || sub.eventId}
                    </p>
                    <h3 className="mt-1 font-display text-base font-bold text-navy">
                      {sub.subEventName}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Venue: {sub.venue} · {sub.isTeamEvent ? 'Team Event' : 'Individual Event'}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(sub.prizeConfiguration || []).map((p) => (
                        <span
                          key={p}
                          className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSubModal({ open: true, item: sub })}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'sub', item: sub })}
                      className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* Coordinators Tab */}
      {tab === 'coordinators' && (
        <div className="grid gap-4 md:grid-cols-2">
          {coordinators.length === 0 ? (
            <div className="md:col-span-2">
              <EmptyState
                icon={KeyRound}
                title="No coordinator access codes created"
                description="Generate event-specific access codes so venue coordinators can submit winners securely."
              />
            </div>
          ) : (
            coordinators.map((coord) => {
              const assignedNames = (coord.assignedEventIds || []).map(
                (id) => events.find((e) => (e.eventId || e.id) === id)?.eventName || id
              )
              return (
                <div
                  key={coord.id}
                  className="saas-card flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        Code Hint: {coord.codeHint || 'HASHED'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          coord.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {coord.isActive ? 'Active' : 'Revoked'}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-bold text-navy">
                      {coord.label}
                    </h3>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-navy">
                        ID: {coord.coordinatorId || coord.id}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(coord.coordinatorId || coord.id)
                          toast.success('Copied', 'Coordinator ID copied to clipboard.')
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                        title="Copy Coordinator ID"
                      >
                        <Copy className="h-3 w-3" /> Copy
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-slate-600">
                      Assigned: {assignedNames.join(', ') || 'None'}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => toggleCoordinatorActive(coord, user?.email)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-navy"
                    >
                      <Power className="h-3.5 w-3.5" />
                      {coord.isActive ? 'Revoke' : 'Re-activate'}
                    </button>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCoordModal({ open: true, item: coord })}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({ kind: 'coord', item: coord })}
                        className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* One-time plain code reveal modal */}
      {revealedCode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-navy">
              Coordinator Access Code Ready
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Copy and share this access code securely with <strong>{revealedCode.label}</strong>.
              For security, SYNORA only stores a SHA-256 hash and will not show this plaintext code again.
            </p>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
              <span className="font-mono text-lg font-bold tracking-wider text-navy">
                {revealedCode.code}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(revealedCode.code)
                  toast.success('Copied', 'Access code copied to clipboard.')
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-royal shadow-xs"
              >
                <Copy className="h-3.5 w-3.5" /> Copy
              </button>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setRevealedCode(null)}
                className="rounded-xl bg-navy px-5 py-2 text-sm font-semibold text-white"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      <EventFormModal
        open={eventModal.open}
        initialEvent={eventModal.item}
        loading={busy}
        onSave={handleSaveEvent}
        onClose={() => setEventModal({ open: false, item: null })}
      />

      <SubEventFormModal
        open={subModal.open}
        initialSubEvent={subModal.item}
        events={events}
        loading={busy}
        onSave={handleSaveSubEvent}
        onClose={() => setSubModal({ open: false, item: null })}
      />

      <CoordinatorFormModal
        open={coordModal.open}
        initialCoordinator={coordModal.item}
        events={events}
        loading={busy}
        onSave={handleSaveCoordinator}
        onClose={() => setCoordModal({ open: false, item: null })}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Confirm Deletion"
        message="Are you sure you want to delete this record? Events with existing winner entries cannot be deleted."
        confirmLabel="Delete"
        variant="danger"
        loading={busy}
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

