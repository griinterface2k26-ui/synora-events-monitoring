import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { RefreshCw, X } from 'lucide-react'
import { coordinatorSchema } from '../../schemas/coordinatorSchema'
import { generateAccessCode } from '../../utils/crypto'
import { FormField, inputClass } from '../common/FormField'

export function CoordinatorFormModal({ open, initialCoordinator, events, loading, onSave, onClose }) {
  const {
    register,
    watch,
    setValue,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(coordinatorSchema),
    defaultValues: {
      label: '',
      assignedEventIds: [],
      assignedSubEventIds: [],
      accessCode: '',
      isActive: true,
    },
  })

  const selectedEventIds = watch('assignedEventIds') || []

  useEffect(() => {
    if (open) {
      reset(
        initialCoordinator
          ? {
              label: initialCoordinator.label || '',
              assignedEventIds: initialCoordinator.assignedEventIds || [],
              assignedSubEventIds: initialCoordinator.assignedSubEventIds || [],
              accessCode: '',
              isActive: initialCoordinator.isActive !== false,
            }
          : {
              label: '',
              assignedEventIds: [],
              assignedSubEventIds: [],
              accessCode: generateAccessCode('EV'),
              isActive: true,
            }
      )
    }
  }, [initialCoordinator, open, reset])

  if (!open) return null

  const toggleEvent = (eventId) => {
    const exists = selectedEventIds.includes(eventId)
    const next = exists
      ? selectedEventIds.filter((id) => id !== eventId)
      : [...selectedEventIds, eventId]
    setValue('assignedEventIds', next, { shouldValidate: true })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="font-display text-lg font-bold text-navy">
            {initialCoordinator ? 'Edit Coordinator Access' : 'Create Coordinator Access Code'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSave)} className="mt-4 space-y-4">
          <FormField label="Coordinator / Venue Label" required error={errors.label?.message}>
            <input type="text" placeholder="e.g., VC Hall Coordinator" className={inputClass} {...register('label')} />
          </FormField>

          <FormField
            label={initialCoordinator ? 'Rotate Access Code (Leave blank to keep existing)' : 'Access Code'}
            error={errors.accessCode?.message}
            hint="Only the SHA-256 hash is stored in Firestore. Save the plain code shown after saving."
          >
            <div className="flex gap-2">
              <input
                type="text"
                placeholder={initialCoordinator ? 'Leave blank to keep current code' : 'EV-XXXX-XXXX'}
                className={`${inputClass} font-mono uppercase`}
                {...register('accessCode')}
              />
              <button
                type="button"
                onClick={() => setValue('accessCode', generateAccessCode('EV'), { shouldValidate: true })}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-navy hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Generate
              </button>
            </div>
          </FormField>

          <FormField label="Assigned Events" required error={errors.assignedEventIds?.message}>
            <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-3">
              {events.map((ev) => {
                const id = ev.eventId || ev.id
                const checked = selectedEventIds.includes(id)
                return (
                  <label key={id} className="flex items-center gap-2.5 text-sm text-navy cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleEvent(id)}
                      className="h-4 w-4 rounded border-slate-300 text-royal"
                    />
                    <span className="font-medium">{ev.eventName}</span>
                    <span className="text-xs text-slate-400">({ev.venue})</span>
                  </label>
                )
              })}
            </div>
          </FormField>

          <label className="flex items-center gap-2.5 text-sm font-medium text-navy">
            <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-royal" {...register('isActive')} />
            Access code is active
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="rounded-xl bg-royal px-5 py-2 text-sm font-semibold text-white hover:bg-royal-dark disabled:opacity-50">
              {loading ? 'Saving...' : initialCoordinator ? 'Update Coordinator' : 'Create Access Code'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

