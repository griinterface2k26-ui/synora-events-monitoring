import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { Database, KeyRound, Save, Trash2 } from 'lucide-react'
import { settingsSchema } from '../schemas/settingsSchema'
import { useSettings } from '../contexts/SettingsContext'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { updateSettings } from '../services/settingsService'
import { purgeSampleTestData, seedSampleTestData } from '../services/seedService'
import { EVENT_STATUS_OPTIONS } from '../utils/constants'
import { FormField, inputClass } from '../components/common/FormField'
import { ConfirmModal } from '../components/common/ConfirmModal'

export function AdminSettingsPage() {
  const { settings } = useSettings()
  const { user } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [purgeOpen, setPurgeOpen] = useState(false)
  const [sampleInfo, setSampleInfo] = useState(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(settingsSchema),
    defaultValues: settings,
  })

  useEffect(() => {
    reset(settings)
  }, [settings, reset])

  const onSave = async (values) => {
    try {
      await updateSettings(values, user?.email)
      toast.success('Settings Updated', 'SYNORA branding and display preferences saved.')
    } catch (err) {
      toast.error('Save Failed', err?.message || 'Unable to update settings.')
    }
  }

  const handleSeedSample = async () => {
    setBusy(true)
    try {
      const res = await seedSampleTestData(user?.email)
      setSampleInfo(res.sampleCoordinatorCode)
      toast.success(
        'Sample Test Data Created',
        `3 sample winners & coordinator code (${res.sampleCoordinatorCode}) added.`
      )
    } catch (err) {
      toast.error('Seeding Failed', err?.message || 'Could not seed sample test data.')
    } finally {
      setBusy(false)
    }
  }

  const handlePurgeSample = async () => {
    setBusy(true)
    try {
      const count = await purgeSampleTestData(user?.email)
      setPurgeOpen(false)
      setSampleInfo(null)
      toast.success('Sample Data Purged', `Removed ${count} sample test document(s) cleanly.`)
    } catch (err) {
      toast.error('Purge Failed', err?.message || 'Unable to remove sample data.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="saas-card rounded-2xl p-5">
        <h1 className="font-display text-2xl font-bold text-navy">System Settings</h1>
        <p className="text-sm text-slate-600">
          Configure meet branding, live auditorium preferences, coordinator access, and sample test data.
        </p>
      </div>

      {/* Branding & Display Preferences */}
      <form
        onSubmit={handleSubmit(onSave)}
        className="saas-card rounded-2xl p-6 space-y-5"
      >
        <h2 className="font-display text-lg font-bold text-navy border-b border-slate-100 pb-3">
          Meet Branding & Display Preferences
        </h2>

        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="Event Title" required error={errors.eventTitle?.message}>
            <input type="text" className={inputClass} {...register('eventTitle')} />
          </FormField>

          <FormField label="Host College / Department Name" required error={errors.collegeName?.message}>
            <input type="text" className={inputClass} {...register('collegeName')} />
          </FormField>

          <FormField label="Event Date" required error={errors.eventDate?.message}>
            <input type="date" className={inputClass} {...register('eventDate')} />
          </FormField>

          <FormField label="Event Status" required error={errors.eventStatus?.message}>
            <select className={inputClass} {...register('eventStatus')}>
              {EVENT_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            label="Logo Image URL (Optional)"
            error={errors.logoUrl?.message}
            hint="Leave blank to use the default SYNORA Trophy Emblem."
          >
            <input type="text" placeholder="https://..." className={inputClass} {...register('logoUrl')} />
          </FormField>

          <FormField
            label="Live Screen Auto-Cycle (Seconds)"
            error={errors.liveRotationSeconds?.message}
          >
            <input type="number" min={5} max={120} className={inputClass} {...register('liveRotationSeconds')} />
          </FormField>
        </div>

        <label className="flex items-center gap-2.5 text-sm font-medium text-navy">
          <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-royal" {...register('showSampleBadge')} />
          Display clearly visible SAMPLE DATA badges when test records exist
        </label>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-royal px-5 py-2.5 text-sm font-semibold text-white hover:bg-royal-dark disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {isSubmitting ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Coordinator Access Management Shortcut */}
      <div className="saas-card flex flex-col gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-blue-50 p-2.5 text-royal">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-navy">
              Coordinator Access Management
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Create, rotate, or revoke venue coordinator access codes and assign events.
            </p>
          </div>
        </div>
        <Link
          to="/admin/events"
          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-navy hover:bg-slate-50"
        >
          Manage Access Codes
        </Link>
      </div>

      {/* Development Sample Test Data Controls */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-amber-100 p-2.5 text-amber-800">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-navy">
              Sample Test Data Management (Pre-Event Testing Only)
            </h3>
            <p className="text-xs text-slate-700 mt-0.5">
              All seeded sample data is strictly flagged with <code className="font-mono">isSampleData: true</code> so it can be cleanly purged before the live Inter-College Meet begins.
            </p>
          </div>
        </div>

        {sampleInfo && (
          <div className="rounded-xl border border-amber-300 bg-white px-4 py-3 text-xs text-navy">
            Sample Coordinator Access Code for testing <code className="font-mono">/entry</code>:{' '}
            <strong className="font-mono text-sm">{sampleInfo}</strong>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleSeedSample}
            disabled={busy}
            className="rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-light disabled:opacity-50"
          >
            Seed Sample Test Data
          </button>
          <button
            type="button"
            onClick={() => setPurgeOpen(true)}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Purge All Sample Test Data
          </button>
        </div>
      </div>

      <ConfirmModal
        open={purgeOpen}
        title="Purge All Sample Test Data?"
        message="This will permanently delete all winners, participants, colleges, and sample coordinator records marked with isSampleData = true. Real production entries will NOT be touched."
        confirmLabel="Purge Sample Data"
        variant="danger"
        loading={busy}
        onConfirm={handlePurgeSample}
        onCancel={() => setPurgeOpen(false)}
      />
    </div>
  )
}

