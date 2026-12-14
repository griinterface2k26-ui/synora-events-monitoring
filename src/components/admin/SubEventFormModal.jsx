import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { X } from 'lucide-react'
import { subEventSchema } from '../../schemas/eventSchema'
import { DEFAULT_PRIZE_CONFIG, PRIZE_POSITIONS } from '../../utils/constants'
import { FormField, inputClass } from '../common/FormField'

export function SubEventFormModal({ open, initialSubEvent, events, loading, onSave, onClose }) {
  const {
    register,
    watch,
    setValue,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(subEventSchema),
    defaultValues: {
      eventId: '',
      subEventName: '',
      venue: '',
      prizeConfiguration: DEFAULT_PRIZE_CONFIG,
      isTeamEvent: false,
      isActive: true,
    },
  })

  const selectedPrizes = watch('prizeConfiguration') || []

  useEffect(() => {
    if (open) {
      reset(
        initialSubEvent
          ? {
              eventId: initialSubEvent.eventId || '',
              subEventName: initialSubEvent.subEventName || '',
              venue: initialSubEvent.venue || '',
              prizeConfiguration: initialSubEvent.prizeConfiguration || DEFAULT_PRIZE_CONFIG,
              isTeamEvent: Boolean(initialSubEvent.isTeamEvent),
              isActive: initialSubEvent.isActive !== false,
            }
          : {
              eventId: events[0]?.eventId || events[0]?.id || '',
              subEventName: '',
              venue: events[0]?.venue || '',
              prizeConfiguration: DEFAULT_PRIZE_CONFIG,
              isTeamEvent: false,
              isActive: true,
            }
      )
    }
  }, [initialSubEvent, events, open, reset])

  if (!open) return null

  const togglePrize = (prize) => {
    const exists = selectedPrizes.includes(prize)
    const next = exists ? selectedPrizes.filter((p) => p !== prize) : [...selectedPrizes, prize]
    setValue('prizeConfiguration', next, { shouldValidate: true })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="font-display text-lg font-bold text-navy">
            {initialSubEvent ? 'Edit Sub-Event' : 'Add Sub-Event / Level'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSave)} className="mt-4 space-y-4">
          <FormField label="Parent Event" required error={errors.eventId?.message}>
            <select className={inputClass} {...register('eventId')}>
              <option value="">Select Parent Event...</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.eventId || ev.id}>
                  {ev.eventName}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Sub-Event Name" required error={errors.subEventName?.message}>
            <input type="text" placeholder="e.g., Level 1 – AI Video Creation" className={inputClass} {...register('subEventName')} />
          </FormField>

          <FormField label="Venue" required error={errors.venue?.message}>
            <input type="text" placeholder="e.g., II MCA Classroom" className={inputClass} {...register('venue')} />
          </FormField>

          <FormField label="Prize Configuration" required error={errors.prizeConfiguration?.message}>
            <div className="flex flex-wrap gap-2">
              {PRIZE_POSITIONS.map((p) => {
                const active = selectedPrizes.includes(p)
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => togglePrize(p)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-royal bg-blue-50 text-royal'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {p}
                  </button>
                )
              })}
            </div>
          </FormField>

          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2.5 text-sm font-medium text-navy">
              <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-royal" {...register('isTeamEvent')} />
              Team Event (shows team fields prominently)
            </label>
            <label className="flex items-center gap-2.5 text-sm font-medium text-navy">
              <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-royal" {...register('isActive')} />
              Sub-event is active
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="rounded-xl bg-royal px-5 py-2 text-sm font-semibold text-white hover:bg-royal-dark disabled:opacity-50">
              {loading ? 'Saving...' : initialSubEvent ? 'Update Sub-Event' : 'Create Sub-Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

