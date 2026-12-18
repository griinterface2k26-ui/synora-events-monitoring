import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  History,
  XCircle,
} from 'lucide-react'
import { subscribeEvents } from '../services/eventService'
import { subscribeColleges } from '../services/participantService'
import {
  approveWinner,
  editWinnerAsAdmin,
  publishWinner,
  rejectWinner,
  subscribeAllWinners,
  unpublishWinner,
} from '../services/winnerService'
import { PRIZE_POSITIONS, WINNER_STATUS } from '../utils/constants'
import { formatDateTime } from '../utils/formatters'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { SearchFilterBar } from '../components/common/SearchFilterBar'
import { DataTable } from '../components/common/DataTable'
import { PrizeBadge, StatusBadge } from '../components/common/StatusBadge'
import { ConfirmModal } from '../components/common/ConfirmModal'
import { WinnerDetailsModal } from '../components/admin/WinnerDetailsModal'
import { WinnerEditModal } from '../components/admin/WinnerEditModal'
import { RejectWinnerModal } from '../components/admin/RejectWinnerModal'
import { WinnerAuditModal } from '../components/admin/WinnerAuditModal'

export function AdminWinnersPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [winners, setWinners] = useState([])
  const [events, setEvents] = useState([])
  const [colleges, setColleges] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [eventFilter, setEventFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [prizeFilter, setPrizeFilter] = useState('')

  const [detailsWinner, setDetailsWinner] = useState(null)
  const [editWinner, setEditWinner] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [auditWinner, setAuditWinner] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null) // { type: 'approve' | 'publish', winner }
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const u1 = subscribeAllWinners(
      (rows) => {
        setWinners(rows)
        setLoading(false)
      },
      () => setLoading(false)
    )
    const u2 = subscribeEvents(setEvents)
    const u3 = subscribeColleges(setColleges)
    return () => {
      u1()
      u2()
      u3()
    }
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return winners.filter((w) => {
      if (eventFilter && w.eventId !== eventFilter) return false
      if (statusFilter && w.status !== statusFilter) return false
      if (prizeFilter && w.prizePosition !== prizeFilter) return false
      if (!q) return true
      return (
        w.participantName?.toLowerCase().includes(q) ||
        w.registrationId?.toLowerCase().includes(q) ||
        w.collegeName?.toLowerCase().includes(q) ||
        w.subEventName?.toLowerCase().includes(q)
      )
    })
  }, [winners, search, eventFilter, statusFilter, prizeFilter])

  const handleConfirmedTransition = async () => {
    if (!confirmAction) return
    setBusy(true)
    try {
      if (confirmAction.type === 'approve') {
        await approveWinner(confirmAction.winner, user?.email)
        toast.success('Winner Approved', `${confirmAction.winner.participantName} is ready to publish.`)
      } else if (confirmAction.type === 'publish') {
        await publishWinner(confirmAction.winner, user?.email)
        toast.success(
          'Winner Published',
          `${confirmAction.winner.participantName} is now live in the Auditorium & Certificate Desk.`
        )
      } else if (confirmAction.type === 'unpublish') {
        await unpublishWinner(confirmAction.winner, user?.email)
        toast.warning(
          'Winner Unpublished',
          `${confirmAction.winner.participantName} removed from Live Display and returned to APPROVED.`
        )
      }
      setConfirmAction(null)
    } catch (err) {
      toast.error('Action Failed', err?.message || 'Unable to update winner status.')
    } finally {
      setBusy(false)
    }
  }

  const handleReject = async (reason) => {
    if (!rejectTarget) return
    setBusy(true)
    try {
      await rejectWinner(rejectTarget, reason, user?.email)
      toast.warning('Entry Rejected', `${rejectTarget.participantName} marked as REJECTED.`)
      setRejectTarget(null)
    } catch (err) {
      toast.error('Rejection Failed', err?.message || 'Unable to reject entry.')
    } finally {
      setBusy(false)
    }
  }

  const handleAdminEdit = async (values) => {
    if (!editWinner) return
    setBusy(true)
    try {
      await editWinnerAsAdmin(editWinner, values, user?.email)
      toast.success('Record Updated', 'Winner details updated and logged to audit trail.')
      setEditWinner(null)
    } catch (err) {
      toast.error('Update Failed', err?.message || 'Unable to save changes.')
    } finally {
      setBusy(false)
    }
  }

  const columns = [
    {
      key: 'sno',
      header: 'S.No',
      render: (_r, idx) => <span className="font-mono text-xs text-slate-500">{idx + 1}</span>,
    },
    {
      key: 'eventName',
      header: 'Event Name',
      render: (r) => (
        <div>
          <span className="font-medium text-navy">{r.eventName}</span>
          {r.venue && <p className="text-xs text-slate-500">{r.venue}</p>}
        </div>
      ),
    },
    {
      key: 'participantName',
      header: 'Team / Participant Name',
      render: (r) => (
        <div>
          <span className="font-semibold text-navy">{r.participantName}</span>
          {r.isSampleData && (
            <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              SAMPLE
            </span>
          )}
          {r.teamMembers?.length > 0 && (
            <p className="mt-0.5 text-xs text-slate-600">
              {r.teamMembers.map((m, i) => `${i + 1}. ${m.name}`).join(', ')}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'registrationId',
      header: 'Registration ID',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy">{r.registrationId || '—'}</span>,
    },
    { key: 'collegeName', header: 'College' },
    {
      key: 'prizePosition',
      header: 'Prize Position',
      render: (r) => <PrizeBadge prize={r.prizePosition} />,
    },
    {
      key: 'submittedAt',
      header: 'Submission Date',
      render: (r) => <span className="text-xs text-slate-500 whitespace-nowrap">{formatDateTime(r.submittedAt)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDetailsWinner(r)}
            title="View Details"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setEditWinner(r)}
            title="Edit"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          {r.status === WINNER_STATUS.PENDING && (
            <button
              type="button"
              onClick={() => setConfirmAction({ type: 'approve', winner: r })}
              title="Approve"
              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-1 text-xs font-semibold text-royal hover:bg-blue-100"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
            </button>
          )}
          {r.status === WINNER_STATUS.APPROVED && (
            <button
              type="button"
              onClick={() => setConfirmAction({ type: 'publish', winner: r })}
              title="Publish Live"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Globe className="h-3.5 w-3.5" /> Publish
            </button>
          )}
          {r.status === WINNER_STATUS.PUBLISHED && (
            <button
              type="button"
              onClick={() => setConfirmAction({ type: 'unpublish', winner: r })}
              title="Unpublish from Live Display"
              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <EyeOff className="h-3.5 w-3.5" /> Unpublish
            </button>
          )}
          {r.status !== WINNER_STATUS.REJECTED && (
            <button
              type="button"
              onClick={() => setRejectTarget(r)}
              title="Reject"
              className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
            >
              <XCircle className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setAuditWinner(r)}
            title="View History"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <History className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="saas-card rounded-2xl p-5">
        <h1 className="font-display text-2xl font-bold text-navy">Winner Verification</h1>
        <p className="text-sm text-slate-600">
          Enforced workflow: PENDING → APPROVED → PUBLISHED. Only published entries appear in Live Results and Certificates.
        </p>
      </div>

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search participant, Reg ID, college, or sub-event..."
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
        emptyTitle="No winner entries match your filters"
        emptyDescription="Waiting for venue coordinators to submit entries or try clearing your filters."
      />

      <WinnerDetailsModal
        open={Boolean(detailsWinner)}
        winner={detailsWinner}
        onClose={() => setDetailsWinner(null)}
      />

      <WinnerEditModal
        open={Boolean(editWinner)}
        winner={editWinner}
        colleges={colleges}
        loading={busy}
        onSave={handleAdminEdit}
        onClose={() => setEditWinner(null)}
      />

      <RejectWinnerModal
        open={Boolean(rejectTarget)}
        winner={rejectTarget}
        loading={busy}
        onConfirm={handleReject}
        onClose={() => setRejectTarget(null)}
      />

      <WinnerAuditModal
        open={Boolean(auditWinner)}
        winner={auditWinner}
        onClose={() => setAuditWinner(null)}
      />

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.type === 'publish'
            ? 'Publish Winner Live?'
            : confirmAction?.type === 'unpublish'
              ? 'Unpublish Winner?'
              : 'Approve Winner Entry?'
        }
        message={
          confirmAction?.type === 'publish'
            ? `Publishing ${confirmAction?.winner?.participantName} (${confirmAction?.winner?.prizePosition}) will immediately display this result on the Main Auditorium Live Screen and Certificate Desk.`
            : confirmAction?.type === 'unpublish'
              ? `Unpublishing ${confirmAction?.winner?.participantName} will remove it from the Main Auditorium Live Screen and Certificate Desk and return its status to APPROVED.`
              : `Approve ${confirmAction?.winner?.participantName} (${confirmAction?.winner?.registrationId}) for ${confirmAction?.winner?.prizePosition}? You can publish it immediately afterward.`
        }
        confirmLabel={
          confirmAction?.type === 'publish'
            ? 'Publish Live'
            : confirmAction?.type === 'unpublish'
              ? 'Unpublish'
              : 'Approve Entry'
        }
        variant={
          confirmAction?.type === 'publish'
            ? 'success'
            : confirmAction?.type === 'unpublish'
              ? 'danger'
              : 'primary'
        }
        loading={busy}
        onConfirm={handleConfirmedTransition}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  )
}

