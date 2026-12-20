import { useEffect, useMemo, useState } from 'react'
import { Building2, Edit3, Plus, Trash2, Users } from 'lucide-react'
import {
  deleteCollege,
  deleteParticipant,
  saveCollege,
  saveParticipant,
  subscribeColleges,
  subscribeParticipants,
} from '../services/participantService'
import { normalizeCollegeName, subscribeRegistrationDb } from '../services/registrationDbService'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { DataTable } from '../components/common/DataTable'
import { SearchFilterBar } from '../components/common/SearchFilterBar'
import { ParticipantFormModal } from '../components/admin/ParticipantFormModal'
import { ConfirmModal } from '../components/common/ConfirmModal'
import { inputClass } from '../components/common/FormField'

export function AdminParticipantsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState('participants')
  const [participants, setParticipants] = useState([])
  const [regDbStudents, setRegDbStudents] = useState([])
  const [colleges, setColleges] = useState([])
  const [search, setSearch] = useState('')
  const [collegeFilter, setCollegeFilter] = useState('')
  const [modal, setModal] = useState({ open: false, item: null })
  const [newCollege, setNewCollege] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const u1 = subscribeParticipants(setParticipants)
    const u2 = subscribeColleges(setColleges)
    const u3 = subscribeRegistrationDb(setRegDbStudents)
    return () => {
      u1()
      u2()
      u3()
    }
  }, [])

  const canonicalParticipants = useMemo(() => {
    const byRegId = new Map()
    // Prefer Registration Database records as source of truth
    regDbStudents.forEach((s) => {
      const regId = (s.uniqueId || s.id || '').toUpperCase()
      if (!regId) return
      byRegId.set(regId, {
        id: regId,
        participantId: regId,
        registrationId: regId,
        participantName: s.studentName || '',
        collegeName: normalizeCollegeName(s.collegeName) || 'NA',
        email: s.email || '',
        teamId: s.teamName || '',
      })
    })
    participants.forEach((p) => {
      const regId = (p.registrationId || p.participantId || p.id || '').toUpperCase()
      if (!regId || byRegId.has(regId)) return
      byRegId.set(regId, {
        ...p,
        collegeName: normalizeCollegeName(p.collegeName) || 'NA',
      })
    })
    return Array.from(byRegId.values()).sort((a, b) =>
      (a.registrationId || '').localeCompare(b.registrationId || '')
    )
  }, [regDbStudents, participants])

  const canonicalColleges = useMemo(() => {
    const map = new Map()
    const addCollege = (rawName, baseDoc = {}) => {
      const clean = normalizeCollegeName(rawName)
      if (!clean) return
      if (!map.has(clean)) {
        map.set(clean, {
          ...baseDoc,
          collegeName: clean,
          collegeId: baseDoc.collegeId || baseDoc.id || clean,
        })
      }
    }
    canonicalParticipants.forEach((p) => addCollege(p.collegeName))
    colleges.forEach((c) => addCollege(c.collegeName, c))
    return Array.from(map.values()).sort((a, b) =>
      (a.collegeName || '').localeCompare(b.collegeName || '')
    )
  }, [canonicalParticipants, colleges])

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase()
    return canonicalParticipants.filter((p) => {
      if (collegeFilter && p.collegeName !== collegeFilter) return false
      if (!q) return true
      return (
        p.participantName?.toLowerCase().includes(q) ||
        p.registrationId?.toLowerCase().includes(q) ||
        p.collegeName?.toLowerCase().includes(q)
      )
    })
  }, [canonicalParticipants, search, collegeFilter])

  const handleSaveParticipant = async (values) => {
    setBusy(true)
    try {
      await saveParticipant(values, user?.email, modal.item?.participantId || modal.item?.id || null)
      toast.success('Participant Saved', `${values.participantName} synced to directory.`)
      setModal({ open: false, item: null })
    } catch (err) {
      toast.error('Save Failed', err?.message || 'Unable to save participant.')
    } finally {
      setBusy(false)
    }
  }

  const handleAddCollege = async (e) => {
    e.preventDefault()
    if (newCollege.trim().length < 2) return
    setBusy(true)
    try {
      await saveCollege(newCollege.trim(), user?.email)
      toast.success('College Added', newCollege.trim())
      setNewCollege('')
    } catch (err) {
      toast.error('Error', err?.message || 'Unable to add college.')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setBusy(true)
    try {
      if (deleteTarget.kind === 'participant') {
        await deleteParticipant(
          deleteTarget.item.participantId || deleteTarget.item.id,
          deleteTarget.item.registrationId,
          user?.email
        )
        toast.info('Removed', 'Participant deleted.')
      } else {
        await deleteCollege(deleteTarget.item.collegeId || deleteTarget.item.id, user?.email)
        toast.info('Removed', 'College deleted.')
      }
      setDeleteTarget(null)
    } catch (err) {
      toast.error('Delete Failed', err?.message || 'Unable to delete record.')
    } finally {
      setBusy(false)
    }
  }

  const participantCols = [
    {
      key: 'sno',
      header: 'S.No',
      render: (_, idx) => (
        <span className="font-mono text-xs font-semibold text-slate-500">{idx + 1}</span>
      ),
    },
    {
      key: 'registrationId',
      header: 'Registration ID',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy">{r.registrationId}</span>,
    },
    {
      key: 'participantName',
      header: 'Participant Name',
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-navy">{r.participantName}</span>
          {r.isSampleData && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              SAMPLE
            </span>
          )}
        </div>
      ),
    },
    { key: 'collegeName', header: 'College' },
    { key: 'email', header: 'Email', render: (r) => <span className="text-xs text-slate-500">{r.email || '—'}</span> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setModal({ open: true, item: r })}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget({ kind: 'participant', item: r })}
            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ]

  const collegeCols = [
    {
      key: 'sno',
      header: 'S.No',
      render: (_, idx) => (
        <span className="font-mono text-xs font-semibold text-slate-500">{idx + 1}</span>
      ),
    },
    {
      key: 'collegeName',
      header: 'College Name',
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-navy">{r.collegeName}</span>
          {r.isSampleData && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              SAMPLE
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'collegeId',
      header: 'College ID',
      render: (r) => <span className="font-mono text-xs text-slate-500">{r.collegeId || r.id}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <button
          type="button"
          onClick={() => setDeleteTarget({ kind: 'college', item: r })}
          className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="saas-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy">
            Participants & Colleges
          </h1>
          <p className="text-sm text-slate-600">
            Pre-registered participants auto-populate in the Coordinator Entry Portal when looked up by Registration ID.
          </p>
        </div>
        {tab === 'participants' && (
          <button
            type="button"
            onClick={() => setModal({ open: true, item: null })}
            className="inline-flex items-center gap-2 rounded-xl bg-royal px-4 py-2 text-sm font-semibold text-white hover:bg-royal-dark"
          >
            <Plus className="h-4 w-4" /> Add Participant
          </button>
        )}
      </div>

      <div className="saas-card inline-flex gap-1 rounded-2xl p-1.5">
        <button
          type="button"
          onClick={() => setTab('participants')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'participants' ? 'bg-navy text-white shadow-xs' : 'text-slate-600 hover:bg-white/70 hover:text-navy'
          }`}
        >
          <Users className="h-4 w-4" /> Participants ({canonicalParticipants.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('colleges')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'colleges' ? 'bg-navy text-white shadow-xs' : 'text-slate-600 hover:bg-white/70 hover:text-navy'
          }`}
        >
          <Building2 className="h-4 w-4" /> Colleges ({canonicalColleges.length})
        </button>
      </div>

      {tab === 'participants' ? (
        <div className="space-y-4">
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by Reg ID, name, or college..."
            filters={[
              {
                key: 'college',
                label: 'College',
                value: collegeFilter,
                onChange: setCollegeFilter,
                options: canonicalColleges.map((c) => ({ value: c.collegeName, label: c.collegeName })),
              },
            ]}
          />
          <DataTable
            columns={participantCols}
            data={filteredParticipants}
            emptyTitle="No participants registered"
            emptyDescription="Add participants to enable instant Registration ID auto-fill for coordinators."
          />
        </div>
      ) : (
        <div className="space-y-4">
          <form onSubmit={handleAddCollege} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row">
            <input
              type="text"
              value={newCollege}
              onChange={(e) => setNewCollege(e.target.value)}
              placeholder="Enter participating college name..."
              className={inputClass}
            />
            <button
              type="submit"
              disabled={busy || newCollege.trim().length < 2}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-royal px-5 py-2.5 text-sm font-semibold text-white hover:bg-royal-dark disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> Add College
            </button>
          </form>

          <DataTable
            columns={collegeCols}
            data={canonicalColleges}
            emptyTitle="No colleges added"
            emptyDescription="Add participating colleges so coordinators can select them from the dropdown."
          />
        </div>
      )}

      <ParticipantFormModal
        open={modal.open}
        initialParticipant={modal.item}
        colleges={canonicalColleges}
        loading={busy}
        onSave={handleSaveParticipant}
        onClose={() => setModal({ open: false, item: null })}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Confirm Removal"
        message="Are you sure you want to delete this record?"
        confirmLabel="Delete"
        variant="danger"
        loading={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

