import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Award,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  History,
  Plus,
  Printer,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
  Database,
} from 'lucide-react'
import { subscribeEvents } from '../services/eventService'
import {
  deleteStudentRegistration,
  downloadRegistrationExcelTemplate,
  EXCEL_TEMPLATE_COLUMNS,
  exportAllEventsSeparately,
  exportAllSheetsWorkbook,
  exportRegistrationSheetToExcel,
  exportSingleEventSheet,
  exportUpdatedRecordsToExcel,
  groupStudentsBySingleEvent,
  importRegistrationStudents,
  normalizeCollegeName,
  saveCloudSheetConfig,
  saveStudentRegistration,
  splitStudentEvents,
  standardizeAllCollegeNames,
  subscribeCloudSheetConfig,
  subscribeRegistrationDb,
  subscribeRegistrationUpdates,
  syncFromCloudSheet,
  updateCertificateWritingStatus,
} from '../services/registrationDbService'
import { formatDateTime } from '../utils/formatters'
import { printHtmlTable } from '../utils/printTable'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { SearchFilterBar } from '../components/common/SearchFilterBar'
import { DataTable } from '../components/common/DataTable'
import { ConfirmModal } from '../components/common/ConfirmModal'
import { StudentFormModal } from '../components/admin/StudentFormModal'
import { ExcelImportModal } from '../components/admin/ExcelImportModal'
import { CloudSheetModal } from '../components/admin/CloudSheetModal'

export function AdminRegistrationDbPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState('master') // 'master' | 'updated' | 'format'
  const [students, setStudents] = useState([])
  const [updates, setUpdates] = useState([])
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [eventFilter, setEventFilter] = useState('')
  const [collegeFilter, setCollegeFilter] = useState('')
  const [certView, setCertView] = useState('all') // 'all' | 'yes' | 'no'
  const [certUpdatingId, setCertUpdatingId] = useState('')

  const [studentModal, setStudentModal] = useState({ open: false, item: null })
  const [importOpen, setImportOpen] = useState(false)
  const [cloudModalOpen, setCloudModalOpen] = useState(false)
  const [cloudConfig, setCloudConfig] = useState(null)
  const [syncing, setSyncing] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [busy, setBusy] = useState(false)

  const studentsRef = useRef(students)
  studentsRef.current = students
  const syncingRef = useRef(false)

  useEffect(() => {
    const u1 = subscribeRegistrationDb(
      (rows) => {
        setStudents(rows)
        setLoading(false)
      },
      () => setLoading(false)
    )
    const u2 = subscribeRegistrationUpdates(setUpdates)
    const u3 = subscribeEvents(setEvents)
    const u4 = subscribeCloudSheetConfig(setCloudConfig)
    return () => {
      u1()
      u2()
      u3()
      u4()
    }
  }, [])

  const runCloudSync = useCallback(
    async (url, silent = false) => {
      if (!url || syncingRef.current) return
      syncingRef.current = true
      setSyncing(true)
      try {
        const res = await syncFromCloudSheet(url, studentsRef.current, user?.email)
        if (!silent || res.importedCount > 0) {
          toast.success(
            'Cloud Sheet Synced',
            res.importedCount > 0
              ? `${res.importedCount} new student(s) added (${res.skippedDuplicates} duplicate/existing skipped).`
              : `Up to date (${res.skippedDuplicates} existing/duplicate row(s) skipped).`
          )
        }
      } catch (err) {
        const msg = err?.message || 'Unable to sync Cloud Sheet.'
        await saveCloudSheetConfig({ lastError: msg }).catch(() => {})
        if (!silent) toast.error('Cloud Sync Failed', msg)
      } finally {
        syncingRef.current = false
        setSyncing(false)
      }
    },
    [toast, user?.email]
  )

  useEffect(() => {
    if (!cloudConfig?.sheetUrl || !cloudConfig?.autoSync) return () => {}
    const ms = Math.max(15, Number(cloudConfig.intervalSeconds) || 30) * 1000
    const timer = setInterval(() => {
      runCloudSync(cloudConfig.sheetUrl, true)
    }, ms)
    return () => clearInterval(timer)
  }, [cloudConfig?.sheetUrl, cloudConfig?.autoSync, cloudConfig?.intervalSeconds, runCloudSync])

  const existingIds = useMemo(
    () => new Set(students.map((s) => s.uniqueId || s.id)),
    [students]
  )

  const canonicalColleges = useMemo(() => {
    const known = []
    students.forEach((s) => {
      const formatted = normalizeCollegeName(s.collegeName, known)
      if (formatted && !known.includes(formatted)) {
        known.push(formatted)
      }
    })
    return known.sort((a, b) => a.localeCompare(b))
  }, [students])

  const collegeOptions = useMemo(
    () => canonicalColleges.map((c) => ({ value: c, label: c })),
    [canonicalColleges]
  )

  const eventOptions = useMemo(() => {
    const uniqueSet = new Set()
    students.forEach((s) => {
      splitStudentEvents(s.eventName).forEach((ev) => uniqueSet.add(ev))
    })
    return [
      { value: '__SINGLE__', label: 'Single Event Only (1)' },
      { value: '__MULTIPLE__', label: 'Both / Multiple Events (2+)' },
      ...Array.from(uniqueSet)
        .sort((a, b) => a.localeCompare(b))
        .map((e) => ({ value: e, label: e })),
    ]
  }, [students])

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase()
    return students.filter((s) => {
      const evList = splitStudentEvents(s.eventName)
      if (eventFilter === '__SINGLE__' && evList.length !== 1) return false
      if (eventFilter === '__MULTIPLE__' && evList.length < 2) return false
      if (
        eventFilter &&
        eventFilter !== '__SINGLE__' &&
        eventFilter !== '__MULTIPLE__' &&
        !evList.includes(eventFilter)
      ) {
        return false
      }
      if (collegeFilter && normalizeCollegeName(s.collegeName, canonicalColleges) !== collegeFilter) {
        return false
      }
      if (!q) return true
      return (
        s.uniqueId?.toLowerCase().includes(q) ||
        s.studentName?.toLowerCase().includes(q) ||
        s.collegeName?.toLowerCase().includes(q) ||
        s.department?.toLowerCase().includes(q) ||
        s.teamName?.toLowerCase().includes(q)
      )
    })
  }, [students, search, eventFilter, collegeFilter, canonicalColleges])

  const singleEventStudents = useMemo(
    () => students.filter((s) => splitStudentEvents(s.eventName).length === 1),
    [students]
  )

  const writtenYesStudents = useMemo(
    () => filteredStudents.filter((s) => s.certificateWritten === 'Yes'),
    [filteredStudents]
  )

  const writtenNoStudents = useMemo(
    () => filteredStudents.filter((s) => s.certificateWritten !== 'Yes'),
    [filteredStudents]
  )

  const totalWrittenYes = useMemo(
    () => students.filter((s) => s.certificateWritten === 'Yes').length,
    [students]
  )

  const certActiveList =
    certView === 'yes' ? writtenYesStudents : certView === 'no' ? writtenNoStudents : filteredStudents

  const handleSetCertificateWritten = async (student, status) => {
    const uid = student.uniqueId || student.id
    setCertUpdatingId(uid)
    try {
      await updateCertificateWritingStatus(uid, status, user?.email)
      toast.success(
        status === 'Yes' ? 'Marked Certificate Written (Yes)' : 'Marked Not Written (No)',
        `${student.studentName} (${uid}) saved to ${status === 'Yes' ? 'Written – Yes' : 'Not Written – No'}.`
      )
    } catch (err) {
      toast.error('Update Failed', err?.message || 'Could not update certificate status.')
    } finally {
      setCertUpdatingId('')
    }
  }

  const multiEventStudents = useMemo(
    () => students.filter((s) => splitStudentEvents(s.eventName).length >= 2),
    [students]
  )

  const filteredUpdates = useMemo(() => {
    const q = search.trim().toLowerCase()
    return updates.filter((u) => {
      if (!q) return true
      return (
        u.uniqueId?.toLowerCase().includes(q) ||
        u.studentName?.toLowerCase().includes(q) ||
        u.collegeName?.toLowerCase().includes(q)
      )
    })
  }, [updates, search])

  const studentsByEvent = useMemo(
    () => groupStudentsBySingleEvent(students),
    [students]
  )

  const printStudentsSheet = (title, list, subtitle = '') => {
    printHtmlTable({
      title,
      subtitle,
      columns: [
        { header: 'S.No', align: 'center', accessor: (_, idx) => idx + 1 },
        { header: 'Unique ID', align: 'center', accessor: (r) => r.uniqueId || '—' },
        { header: 'Full Name', accessor: (r) => r.studentName || '—' },
        { header: 'Programme', accessor: (r) => r.programme || '—' },
        { header: 'College', accessor: (r) => r.collegeName || '—' },
        { header: 'Dept / Year', accessor: (r) => [r.department, r.year].filter(Boolean).join(' · ') || '—' },
        { header: 'Event', accessor: (r) => r.eventName || '—' },
        { header: 'Phone', align: 'center', accessor: (r) => r.phone || '—' },
        { header: 'Txn ID', accessor: (r) => r.transactionId || '—' },
      ],
      rows: list,
    })
  }

  const handleSaveStudent = async (values) => {
    setBusy(true)
    try {
      const uid = await saveStudentRegistration(
        values,
        user?.email,
        studentModal.item,
        existingIds,
        students
      )
      toast.success(
        studentModal.item ? 'Student Updated' : 'Student Added',
        studentModal.item
          ? `${values.studentName} (${uid}) updated and recorded in the Updated Records Sheet.`
          : `${values.studentName} assigned Unique ID: ${uid}`
      )
      setStudentModal({ open: false, item: null })
    } catch (err) {
      toast.error('Save Failed', err?.message || 'Unable to save student record.')
    } finally {
      setBusy(false)
    }
  }

  const handleExcelImport = async (rows) => {
    setBusy(true)
    try {
      const count = await importRegistrationStudents(rows, user?.email)
      toast.success(
        'Excel Imported',
        `${count} student(s) synced across Master, Event-Wise, Colleges & Coordinator Lookup.`
      )
      setImportOpen(false)
    } catch (err) {
      toast.error('Import Failed', err?.message || 'Unable to import Excel records.')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteConfirmed = async () => {
    if (!deleteTarget) return
    setBusy(true)
    try {
      await deleteStudentRegistration(deleteTarget.uniqueId || deleteTarget.id)
      toast.info('Removed', `${deleteTarget.studentName} deleted from Registration Database.`)
      setDeleteTarget(null)
    } catch (err) {
      toast.error('Delete Failed', err?.message || 'Unable to delete record.')
    } finally {
      setBusy(false)
    }
  }

  const masterColumns = [
    {
      key: 'sno',
      header: 'S.No',
      render: (_, idx) => (
        <span className="font-mono text-xs font-semibold text-slate-500">{idx + 1}</span>
      ),
    },
    {
      key: 'uniqueId',
      header: 'Unique ID',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-navy">
            {r.uniqueId}
          </span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(r.uniqueId)
              toast.success('Copied', `Unique ID ${r.uniqueId} copied.`)
            }}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-navy"
            title="Copy Unique ID"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
    {
      key: 'studentName',
      header: 'Full Name',
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.studentName}</p>
          {r.programme && <p className="text-xs text-slate-500">{r.programme}</p>}
          {r.teamName && <p className="text-xs text-royal font-medium">Team: {r.teamName}</p>}
        </div>
      ),
    },
    { key: 'collegeName', header: 'College' },
    {
      key: 'department',
      header: 'Dept / Year',
      render: (r) => (
        <span className="text-xs text-slate-600">
          {[r.department, r.year].filter(Boolean).join(' · ') || '—'}
        </span>
      ),
    },
    {
      key: 'eventName',
      header: 'Event',
      render: (r) => {
        const list = splitStudentEvents(r.eventName)
        if (list.length === 0) return <span className="text-xs text-slate-400">—</span>
        return (
          <div className="flex flex-wrap gap-1.5">
            {list.map((ev) => (
              <span
                key={ev}
                className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${
                  list.length >= 2
                    ? 'border border-blue-200 bg-blue-50 text-royal'
                    : 'bg-slate-100 text-navy'
                }`}
              >
                {ev}
              </span>
            ))}
          </div>
        )
      },
    },
    {
      key: 'payment',
      header: 'Payment / Txn ID',
      render: (r) => (
        <div className="text-xs text-slate-600">
          {r.transactionId && <p className="font-mono font-semibold text-navy">{r.transactionId}</p>}
          {r.paymentDate && <p>{r.paymentDate}</p>}
          {r.paymentProof && /^https?:\/\//i.test(r.paymentProof) ? (
            <a
              href={r.paymentProof}
              target="_blank"
              rel="noreferrer"
              className="text-royal font-semibold hover:underline"
            >
              View Proof ↗
            </a>
          ) : (
            r.paymentProof && <p className="text-slate-400">{r.paymentProof}</p>
          )}
          {!r.transactionId && !r.paymentDate && !r.paymentProof && '—'}
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (r) => (
        <div className="text-xs text-slate-600">
          {r.phone && <p className="font-mono">{r.phone}</p>}
          {r.email && <p>{r.email}</p>}
          {!r.phone && !r.email && '—'}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setStudentModal({ open: true, item: r })}
            title="Edit & Log to Updated Sheet"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            title="Delete Student"
            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ]

  const certColumns = [
    {
      key: 'sno',
      header: 'S.No',
      render: (_, idx) => (
        <span className="font-mono text-xs font-semibold text-slate-500">{idx + 1}</span>
      ),
    },
    {
      key: 'uniqueId',
      header: 'Unique ID',
      render: (r) => (
        <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-navy">
          {r.uniqueId}
        </span>
      ),
    },
    {
      key: 'studentName',
      header: 'Participant Name',
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.studentName}</p>
          {r.programme && r.programme !== 'NA' && (
            <p className="text-xs text-slate-500">{r.programme}</p>
          )}
        </div>
      ),
    },
    { key: 'collegeName', header: 'College' },
    {
      key: 'eventName',
      header: 'Event',
      render: (r) => {
        const list = splitStudentEvents(r.eventName)
        return (
          <div className="flex flex-wrap gap-1">
            {list.map((ev) => (
              <span
                key={ev}
                className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-navy"
              >
                {ev}
              </span>
            ))}
          </div>
        )
      },
    },
    {
      key: 'certificateWritten',
      header: 'Certificate Written',
      render: (r) => {
        const isYes = r.certificateWritten === 'Yes'
        const uid = r.uniqueId || r.id
        const isSaving = certUpdatingId === uid
        return (
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSetCertificateWritten(r, 'Yes')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                isYes
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-emerald-700'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Yes
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSetCertificateWritten(r, 'No')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                !isYes
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white hover:text-amber-700'
              }`}
            >
              <XCircle className="h-3.5 w-3.5" />
              No
            </button>
          </div>
        )
      },
    },
  ]

  const updateColumns = [
    {
      key: 'sno',
      header: 'S.No',
      render: (_, idx) => (
        <span className="font-mono text-xs font-semibold text-slate-500">{idx + 1}</span>
      ),
    },
    {
      key: 'uniqueId',
      header: 'Unique ID',
      render: (r) => (
        <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-navy">
          {r.uniqueId}
        </span>
      ),
    },
    {
      key: 'studentName',
      header: 'Student Name',
      render: (r) => <span className="font-semibold text-navy">{r.studentName}</span>,
    },
    { key: 'collegeName', header: 'College' },
    {
      key: 'changes',
      header: 'Updated Fields (Old → New)',
      render: (r) => (
        <ul className="space-y-1 text-xs">
          {(r.changes || []).map((c, idx) => (
            <li key={idx} className="rounded bg-amber-50/80 px-2 py-1 text-slate-700">
              <span className="font-semibold text-navy">{c.field}:</span>{' '}
              <span className="text-red-600 line-through">{c.oldValue}</span> →{' '}
              <span className="font-semibold text-emerald-700">{c.newValue}</span>
            </li>
          ))}
        </ul>
      ),
    },
    { key: 'updatedBy', header: 'Updated By', render: (r) => <span className="text-xs">{r.updatedBy}</span> },
    {
      key: 'updatedAt',
      header: 'Updated At',
      render: (r) => <span className="text-xs text-slate-500">{formatDateTime(r.updatedAt)}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="saas-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-navy">
            Registration Database
          </h1>
          <p className="text-sm text-slate-600">
            Manage registered students with Unique IDs, import from Excel, and track edits in the separate Updated Records Sheet.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={downloadRegistrationExcelTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-royal" />
            Excel Format
          </button>
          <button
            type="button"
            onClick={() => setCloudModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-royal/30 bg-blue-50/70 px-3.5 py-2 text-xs font-semibold text-royal hover:bg-blue-100/70"
          >
            <Cloud className="h-4 w-4" />
            {cloudConfig?.sheetUrl ? 'Cloud Sheet Linked' : 'Link Cloud Sheet'}
          </button>
          {students.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                try {
                  const fixed = await standardizeAllCollegeNames(students, user?.email)
                  toast.success(
                    'Colleges & Events Merged',
                    fixed > 0
                      ? `Standardized and merged ${fixed} student record(s) across Colleges & Events.`
                      : 'All college and event names are already merged and standardized.'
                  )
                } catch (err) {
                  toast.error('Merge Failed', err?.message || 'Unable to merge college and event names.')
                } finally {
                  setBusy(false)
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:bg-slate-50"
            >
              <Sparkles className="h-4 w-4 text-gold" />
              Merge Colleges & Events
            </button>
          )}
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Upload className="h-4 w-4" />
            Import Excel
          </button>
          <button
            type="button"
            onClick={() => setStudentModal({ open: true, item: null })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-royal px-4 py-2 text-sm font-semibold text-white hover:bg-royal-dark"
          >
            <Plus className="h-4 w-4" />
            Add Student
          </button>
        </div>
      </div>

      {cloudConfig?.sheetUrl && (
        <div className="saas-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${
                cloudConfig.autoSync
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Cloud className="h-3.5 w-3.5" />
              {cloudConfig.autoSync
                ? `Auto-Sync ON (every ${cloudConfig.intervalSeconds || 30}s)`
                : 'Cloud Sheet Linked (Manual Sync)'}
            </span>
            {cloudConfig.lastSyncedAt && (
              <span className="text-slate-600">
                Last synced: {new Date(cloudConfig.lastSyncedAt).toLocaleTimeString()} ·{' '}
                {cloudConfig.lastSyncedCount || 0} new
              </span>
            )}
            {cloudConfig.lastError && (
              <span className="font-medium text-red-600">{cloudConfig.lastError}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={() => runCloudSync(cloudConfig.sheetUrl, false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3 py-1.5 font-semibold text-white hover:bg-navy-light disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-gold ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : 'Sync Now'}
            </button>
            <button
              type="button"
              onClick={() => setCloudModalOpen(true)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-navy hover:bg-slate-50"
            >
              Settings
            </button>
          </div>
        </div>
      )}

      {/* Portal Sheet Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="saas-card inline-flex flex-wrap gap-1 rounded-2xl p-1.5">
          <button
            type="button"
            onClick={() => setTab('master')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'master' ? 'bg-navy text-white shadow-xs' : 'text-slate-600 hover:bg-white/70 hover:text-navy'
            }`}
          >
            <Database className="h-4 w-4" />
            Master Sheet ({students.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('events')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'events' ? 'bg-navy text-white shadow-xs' : 'text-slate-600 hover:bg-white/70 hover:text-navy'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Event-Wise Sheets ({studentsByEvent.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('certWriting')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'certWriting' ? 'bg-navy text-white shadow-xs' : 'text-slate-600 hover:bg-white/70 hover:text-navy'
            }`}
          >
            <Award className="h-4 w-4 text-gold" />
            Certification Writing ({totalWrittenYes}/{students.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('updated')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'updated' ? 'bg-navy text-white shadow-xs' : 'text-slate-600 hover:bg-white/70 hover:text-navy'
            }`}
          >
            <History className="h-4 w-4" />
            Updated Records Sheet ({updates.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('format')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'format' ? 'bg-navy text-white shadow-xs' : 'text-slate-600 hover:bg-white/70 hover:text-navy'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Excel Format Guide
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {students.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => exportAllSheetsWorkbook(students, updates)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-navy-light"
              >
                <Download className="h-4 w-4 text-gold" />
                Export All Sheets (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => {
                  const count = exportAllEventsSeparately(students)
                  toast.success(`Downloading ${count} separate event Excel file(s)...`)
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-navy/20 bg-white px-4 py-2 text-xs font-semibold text-navy shadow-xs hover:bg-slate-50"
              >
                <Download className="h-4 w-4 text-royal" />
                Export Separate Event Files ({studentsByEvent.length})
              </button>
            </>
          )}
          {tab === 'master' && students.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => exportRegistrationSheetToExcel(filteredStudents)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy shadow-xs hover:bg-slate-50"
              >
                <Download className="h-4 w-4 text-emerald-600" />
                Export Master Sheet
              </button>
              <button
                type="button"
                onClick={() =>
                  printStudentsSheet(
                    'Registration Database — Master Sheet',
                    filteredStudents,
                    eventFilter || collegeFilter
                      ? 'Filtered View'
                      : 'All Registered Students'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy shadow-xs hover:bg-slate-50"
              >
                <Printer className="h-4 w-4 text-royal" />
                Print Master Sheet
              </button>
            </>
          )}
          {tab === 'updated' && updates.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => exportUpdatedRecordsToExcel(filteredUpdates)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy shadow-xs hover:bg-slate-50"
              >
                <Download className="h-4 w-4 text-emerald-600" />
                Export Updated Sheet
              </button>
              <button
                type="button"
                onClick={() =>
                  printHtmlTable({
                    title: 'Registration Database — Updated Records Sheet',
                    columns: [
                      { header: 'S.No', align: 'center', accessor: (_, idx) => idx + 1 },
                      { header: 'Action', align: 'center', accessor: (r) => r.actionType || 'UPDATED' },
                      { header: 'Unique ID', align: 'center', accessor: (r) => r.uniqueId || '—' },
                      { header: 'Student Name', accessor: (r) => r.studentName || '—' },
                      { header: 'College', accessor: (r) => r.collegeName || '—' },
                      {
                        header: 'Changes',
                        accessor: (r) =>
                          (r.changes || [])
                            .map((c) => `${c.field}: ${c.oldValue} -> ${c.newValue}`)
                            .join(' | ') || '—',
                      },
                      { header: 'Updated By', accessor: (r) => r.updatedBy || '—' },
                    ],
                    rows: filteredUpdates,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-navy shadow-xs hover:bg-slate-50"
              >
                <Printer className="h-4 w-4 text-royal" />
                Print Updated Sheet
              </button>
            </>
          )}
        </div>
      </div>

      {tab === 'master' && (
        <div className="space-y-4">
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by Unique ID, Student Name, College, Dept, or Team..."
            filters={[
              {
                key: 'event',
                label: 'Event',
                value: eventFilter,
                onChange: setEventFilter,
                options: eventOptions,
              },
              {
                key: 'college',
                label: 'College',
                value: collegeFilter,
                onChange: setCollegeFilter,
                options: collegeOptions,
              },
            ]}
          />

          <DataTable
            columns={masterColumns}
            data={filteredStudents}
            loading={loading}
            rowKey={(r) => r.uniqueId || r.id}
            emptyTitle="No students in Registration Database yet"
            emptyDescription="Add students manually or import your Excel registration sheet. Every student receives a Unique ID."
          />
        </div>
      )}

      {tab === 'certWriting' && (
        <div className="space-y-4">
          <div className="saas-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <div className="inline-flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setCertView('all')}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  certView === 'all' ? 'bg-navy text-white shadow-xs' : 'text-slate-600 hover:text-navy'
                }`}
              >
                All Names ({filteredStudents.length})
              </button>
              <button
                type="button"
                onClick={() => setCertView('yes')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  certView === 'yes'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 hover:bg-white'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Written – Yes ({writtenYesStudents.length})
              </button>
              <button
                type="button"
                onClick={() => setCertView('no')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  certView === 'no'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-700 hover:bg-white'
                }`}
              >
                <XCircle className="h-3.5 w-3.5" />
                Not Written – No ({writtenNoStudents.length})
              </button>
            </div>

            {certActiveList.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportRegistrationSheetToExcel(certActiveList, {
                      fileName:
                        certView === 'yes'
                          ? 'SYNORA_Certificates_Written_Yes.xlsx'
                          : certView === 'no'
                            ? 'SYNORA_Certificates_Not_Written_No.xlsx'
                            : 'SYNORA_Certification_Writing_All.xlsx',
                      sheetName:
                        certView === 'yes'
                          ? 'Written Yes'
                          : certView === 'no'
                            ? 'Not Written No'
                            : 'Certification Writing',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-600" />
                  Export Excel ({certActiveList.length})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    printStudentsSheet(
                      certView === 'yes'
                        ? 'Certification Writing — Written (Yes)'
                        : certView === 'no'
                          ? 'Certification Writing — Not Written (No)'
                          : 'Certification Writing — All Participants',
                      certActiveList,
                      `${certActiveList.length} participant(s)`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5 text-royal" />
                  Print List
                </button>
              </div>
            )}
          </div>

          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search participant name, Unique ID, or College..."
            filters={[
              {
                key: 'event',
                label: 'Event',
                value: eventFilter,
                onChange: setEventFilter,
                options: eventOptions,
              },
              {
                key: 'college',
                label: 'College',
                value: collegeFilter,
                onChange: setCollegeFilter,
                options: collegeOptions,
              },
            ]}
          />

          <DataTable
            columns={certColumns}
            data={certActiveList}
            loading={loading}
            rowKey={(r) => `cert-${r.uniqueId || r.id}`}
            emptyTitle={
              certView === 'yes'
                ? 'No certificates marked Yes yet'
                : certView === 'no'
                  ? 'All filtered participants have certificates written!'
                  : 'No participants found'
            }
            emptyDescription="Use the Yes / No toggle on each participant row to track certificate writing."
          />
        </div>
      )}

      {tab === 'events' && (
        <div className="space-y-6">
          {multiEventStudents.length > 0 && (
            <div className="space-y-3">
              <div className="saas-card flex items-center justify-between rounded-2xl border-l-4 border-l-gold px-5 py-3.5">
                <div>
                  <h2 className="font-display text-base font-bold text-navy">
                    Both / Multiple Events (2+ Events)
                  </h2>
                  <p className="text-xs text-slate-600">
                    {multiEventStudents.length} participant(s) registered for multiple events
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      printStudentsSheet(
                        'Both / Multiple Events (2+ Events)',
                        multiEventStudents,
                        'Participants registered in 2 or more events'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5 text-royal" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => exportSingleEventSheet('Multiple Events (2+)', multiEventStudents)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-600" />
                    Export Multiple Events
                  </button>
                </div>
              </div>
              <DataTable
                columns={masterColumns}
                data={multiEventStudents}
                rowKey={(r) => `multi-${r.uniqueId || r.id}`}
              />
            </div>
          )}

          {singleEventStudents.length > 0 && (
            <div className="space-y-3">
              <div className="saas-card flex items-center justify-between rounded-2xl border-l-4 border-l-royal px-5 py-3.5">
                <div>
                  <h2 className="font-display text-base font-bold text-navy">
                    Single Event Only (1 Event)
                  </h2>
                  <p className="text-xs text-slate-600">
                    {singleEventStudents.length} participant(s) registered for one event only
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      printStudentsSheet(
                        'Single Event Only (1 Event)',
                        singleEventStudents,
                        'Participants registered in one event only'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5 text-royal" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => exportSingleEventSheet('Single Event Only', singleEventStudents)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-600" />
                    Export Single Event Only
                  </button>
                </div>
              </div>
              <DataTable
                columns={masterColumns}
                data={singleEventStudents}
                rowKey={(r) => `single-${r.uniqueId || r.id}`}
              />
            </div>
          )}

          {studentsByEvent.length === 0 ? (
            <DataTable
              columns={masterColumns}
              data={[]}
              emptyTitle="No event-wise sheets yet"
              emptyDescription="Import an Excel sheet or add a student to automatically generate event-wise sheets."
            />
          ) : (
            studentsByEvent.map(([eventName, eventStudents]) => (
              <div key={eventName} className="space-y-3">
                <div className="saas-card flex items-center justify-between rounded-2xl px-5 py-3.5">
                  <div>
                    <h2 className="font-display text-base font-bold text-navy">{eventName}</h2>
                    <p className="text-xs text-slate-600">{eventStudents.length} registered student(s)</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        printStudentsSheet(
                          `Event Sheet — ${eventName}`,
                          eventStudents,
                          `${eventStudents.length} registered student(s)`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50"
                    >
                      <Printer className="h-3.5 w-3.5 text-royal" />
                      Print Event Sheet
                    </button>
                    <button
                      type="button"
                      onClick={() => exportSingleEventSheet(eventName, eventStudents)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5 text-emerald-600" />
                      Export Event Sheet
                    </button>
                  </div>
                </div>
                <DataTable
                  columns={masterColumns}
                  data={eventStudents}
                  rowKey={(r) => r.uniqueId || r.id}
                />
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'updated' && (
        <div className="space-y-4">
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search updated records by Unique ID, Student Name, or College..."
          />

          <DataTable
            columns={updateColumns}
            data={filteredUpdates}
            rowKey={(r) => r.updateId || r.id}
            emptyTitle="No updated records yet"
            emptyDescription="Whenever you edit a student's details in the Master Registration Sheet, the change is automatically recorded in this separate Updated Records Sheet."
          />
        </div>
      )}

      {tab === 'format' && (
        <div className="saas-card rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-navy">
                Excel Import Format Specification
              </h2>
              <p className="text-xs text-slate-600">
                Prepare your `.xlsx`, `.xls`, or `.csv` file with these column headers on Row 1.
              </p>
            </div>
            <button
              type="button"
              onClick={downloadRegistrationExcelTemplate}
              className="inline-flex items-center gap-2 rounded-xl bg-royal px-4 py-2 text-xs font-semibold text-white hover:bg-royal-dark"
            >
              <Download className="h-4 w-4" />
              Download Sample Excel Template
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Column Header</th>
                  <th className="px-4 py-3">Requirement</th>
                  <th className="px-4 py-3">Example Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {EXCEL_TEMPLATE_COLUMNS.map((col) => (
                  <tr key={col.header}>
                    <td className="px-4 py-2.5 font-mono font-semibold text-navy">{col.header}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                          col.required ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {col.note}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{col.example}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <StudentFormModal
        open={studentModal.open}
        initialStudent={studentModal.item}
        events={events}
        existingIds={existingIds}
        loading={busy}
        onSave={handleSaveStudent}
        onClose={() => setStudentModal({ open: false, item: null })}
      />

      <ExcelImportModal
        open={importOpen}
        existingIds={existingIds}
        existingStudents={students}
        loading={busy}
        onImport={handleExcelImport}
        onClose={() => setImportOpen(false)}
      />

      <CloudSheetModal
        open={cloudModalOpen}
        initialConfig={cloudConfig}
        syncing={syncing}
        onSaveAndSync={async (cfg) => {
          await saveCloudSheetConfig(cfg)
          await runCloudSync(cfg.sheetUrl, false)
          setCloudModalOpen(false)
        }}
        onClose={() => setCloudModalOpen(false)}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Registered Student?"
        message={`Remove ${deleteTarget?.studentName} (${deleteTarget?.uniqueId}) from the Registration Database?`}
        confirmLabel="Delete"
        variant="danger"
        loading={busy}
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

