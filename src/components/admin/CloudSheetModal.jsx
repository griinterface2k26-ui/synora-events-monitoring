import { useEffect, useState } from 'react'
import { Cloud, RefreshCw, X, CheckCircle2, AlertCircle } from 'lucide-react'
import { buildGoogleSheetCsvUrl } from '../../services/registrationDbService'
import { FormField, inputClass } from '../common/FormField'

export function CloudSheetModal({
  open,
  initialConfig,
  syncing,
  onSaveAndSync,
  onClose,
}) {
  const [sheetUrl, setSheetUrl] = useState('')
  const [autoSync, setAutoSync] = useState(true)
  const [intervalSeconds, setIntervalSeconds] = useState(30)

  useEffect(() => {
    if (open) {
      setSheetUrl(initialConfig?.sheetUrl || '')
      setAutoSync(initialConfig?.autoSync ?? true)
      setIntervalSeconds(initialConfig?.intervalSeconds || 30)
    }
  }, [open, initialConfig])

  if (!open) return null

  const previewCsvUrl = buildGoogleSheetCsvUrl(sheetUrl)

  const handleSubmit = async (e) => {
    e.preventDefault()
    await onSaveAndSync({
      sheetUrl: sheetUrl.trim(),
      autoSync,
      intervalSeconds: Number(intervalSeconds) || 30,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-5">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-5 w-5 text-royal" />
            <div>
              <h3 className="font-display text-lg font-bold text-navy">
                Link Cloud Sheet (Google Sheets Auto-Sync)
              </h3>
              <p className="text-xs text-slate-500">
                Automatically pull new registrations from your Google Sheet into Master, Event-Wise & Lookup sheets.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs text-slate-700 space-y-1.5">
          <p className="font-bold text-navy">How to connect your Google Sheet (2 steps):</p>
          <p>
            1. In Google Sheets, click <strong>Share → Anyone with the link (Viewer)</strong> — or{' '}
            <strong>File → Share → Publish to web → CSV</strong>.
          </p>
          <p>
            2. Paste the Google Sheet URL below. Duplicate <strong>Mobile Numbers</strong> and{' '}
            <strong>Transaction IDs</strong> are automatically blocked, and <strong>College Names</strong> are auto-formatted.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField
            label="Google Sheet URL or Published CSV Link"
            required
            hint="Example: https://docs.google.com/spreadsheets/d/1ABC.../edit#gid=0"
          >
            <input
              type="url"
              required
              placeholder="https://docs.google.com/spreadsheets/d/..."
              value={sheetUrl}
              onChange={(e) => setSheetUrl(e.target.value)}
              className={inputClass}
            />
          </FormField>

          {previewCsvUrl && (
            <div className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600 break-all">
              <span className="font-semibold text-navy">CSV Feed URL:</span> {previewCsvUrl}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-navy cursor-pointer">
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-royal"
              />
              Enable Auto-Sync
            </label>

            <FormField label="Sync Interval">
              <select
                value={intervalSeconds}
                onChange={(e) => setIntervalSeconds(Number(e.target.value))}
                disabled={!autoSync}
                className={inputClass}
              >
                <option value={15}>Every 15 seconds</option>
                <option value={30}>Every 30 seconds</option>
                <option value={60}>Every 60 seconds</option>
              </select>
            </FormField>
          </div>

          {initialConfig?.lastError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{initialConfig.lastError}</span>
            </div>
          )}

          {initialConfig?.lastSyncedAt && !initialConfig?.lastError && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Last synced: {new Date(initialConfig.lastSyncedAt).toLocaleString()} ·{' '}
                {initialConfig.lastSyncedCount || 0} new imported
                {initialConfig.lastSkippedDuplicates
                  ? ` · ${initialConfig.lastSkippedDuplicates} duplicate/existing skipped`
                  : ''}
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={syncing || !sheetUrl.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-2 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 text-gold ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing...' : 'Save & Sync Now'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

