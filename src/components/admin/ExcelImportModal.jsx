import { useState } from 'react'
import { Download, FileSpreadsheet, Upload, X, AlertCircle, CheckCircle2 } from 'lucide-react'
import {
  downloadRegistrationExcelTemplate,
  EXCEL_TEMPLATE_COLUMNS,
  parseRegistrationExcelFile,
} from '../../services/registrationDbService'

export function ExcelImportModal({ open, existingIds, existingStudents = [], loading, onImport, onClose }) {
  const [parsed, setParsed] = useState(null)
  const [error, setError] = useState('')
  const [fileName, setFileName] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [allowSharedTxn, setAllowSharedTxn] = useState(true)

  if (!open) return null

  const runParse = async (file, sharedTxnFlag) => {
    if (!file) return
    setError('')
    setParsed(null)
    try {
      const res = await parseRegistrationExcelFile(file, existingIds, existingStudents, {
        allowSharedTxn: sharedTxnFlag,
      })
      setParsed(res)
    } catch (err) {
      setError(err?.message || 'Unable to parse Excel file.')
    }
  }

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    setSelectedFile(file)
    await runParse(file, allowSharedTxn)
  }

  const handleToggleSharedTxn = async (checked) => {
    setAllowSharedTxn(checked)
    if (selectedFile) {
      await runParse(selectedFile, checked)
    }
  }

  const handleConfirm = async () => {
    if (!parsed?.validRows?.length) return
    await onImport(parsed.validRows)
    setParsed(null)
    setFileName('')
    setSelectedFile(null)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-5">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="font-display text-lg font-bold text-navy">
                Import Students from Excel (.xlsx / .xls / .csv)
              </h3>
              <p className="text-xs text-slate-500">
                Unique IDs are automatically generated for any row without a Unique ID.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Excel Format Guide */}
        <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-navy">
              Required Excel Column Format
            </p>
            <button
              type="button"
              onClick={downloadRegistrationExcelTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-royal hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download Sample Excel Format
            </button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="min-w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-3 py-2">Column Header</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Example</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {EXCEL_TEMPLATE_COLUMNS.map((col) => (
                  <tr key={col.header}>
                    <td className="px-3 py-1.5 font-mono font-semibold text-navy">{col.header}</td>
                    <td className="px-3 py-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          col.required ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {col.note}
                      </span>
                    </td>
                    <td className="px-3 py-1.5 text-slate-600">{col.example}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-medium text-navy cursor-pointer">
          <input
            type="checkbox"
            checked={allowSharedTxn}
            onChange={(e) => handleToggleSharedTxn(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-royal"
          />
          <span>
            Allow shared Transaction IDs (for group / college bulk payments — still blocks duplicate Mobile Numbers)
          </span>
        </label>

        {/* File Picker */}
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/60 p-6 text-center transition hover:border-royal hover:bg-blue-50/30">
          <Upload className="h-7 w-7 text-royal" />
          <p className="mt-2 text-sm font-semibold text-navy">
            {fileName ? `Selected: ${fileName}` : 'Click to choose Excel (.xlsx, .xls, .csv) file'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">First sheet will be read automatically</p>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {parsed && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {parsed.sheetsScanned > 1 && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                  {parsed.sheetsScanned} sheets analyzed
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {parsed.addedCount ?? parsed.validRows.length} new to add
              </span>
              {(parsed.updatedCount || 0) > 0 && (
                <span className="rounded-full bg-blue-50 px-3 py-1 text-royal">
                  {parsed.updatedCount} existing to update
                </span>
              )}
              {(parsed.unchangedCount || 0) > 0 && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                  {parsed.unchangedCount} already up-to-date
                </span>
              )}
              {parsed.invalidRows.length > 0 && (
                <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-800">
                  {parsed.invalidRows.length} skipped (missing fields / duplicate Phone or Txn ID)
                </span>
              )}
            </div>

            {parsed.validRows.length > 0 && (
              <div className="max-h-52 overflow-auto rounded-xl border border-slate-200">
                <table className="min-w-full text-left text-xs">
                  <thead className="bg-slate-50 font-bold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Action</th>
                      <th className="px-3 py-2">Unique ID</th>
                      <th className="px-3 py-2">Student Name</th>
                      <th className="px-3 py-2">College</th>
                      <th className="px-3 py-2">Event</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsed.validRows.slice(0, 15).map((r) => (
                      <tr key={r.uniqueId}>
                        <td className="px-3 py-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              r._action === 'UPDATE'
                                ? 'bg-blue-50 text-royal'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {r._action === 'UPDATE' ? 'UPDATE' : 'NEW'}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 font-mono font-semibold text-navy">{r.uniqueId}</td>
                        <td className="px-3 py-1.5 font-medium text-navy">{r.studentName}</td>
                        <td className="px-3 py-1.5 text-slate-600">{r.collegeName}</td>
                        <td className="px-3 py-1.5 text-slate-600">{r.eventName || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsed.validRows.length > 15 && (
                  <p className="bg-slate-50 px-3 py-1.5 text-[11px] text-slate-500">
                    Showing first 15 of {parsed.validRows.length} rows...
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading || !parsed?.validRows?.length}
            onClick={handleConfirm}
            className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? 'Syncing...' : `Apply ${parsed?.validRows?.length || 0} Change(s)`}
          </button>
        </div>
      </div>
    </div>
  )
}

