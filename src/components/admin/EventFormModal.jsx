import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { X } from 'lucide-react'
import { eventSchema } from '../../schemas/eventSchema'
import { FormField, inputClass } from '../common/FormField'

export function EventFormModal({ open, initialEvent, loading, onSave, onClose }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      eventName: '',
      category: 'Technical',
      venue: '',
      description: '',
      isActive: true,
    },
  })

  useEffect(() => {
    if (open) {
      reset(
        initialEvent
          ? {
              eventName: initialEvent.eventName || '',
              category: initialEvent.category || 'Technical',
              venue: initialEvent.venue || '',
              description: initialEvent.description || '',
              isActive: initialEvent.isActive !== false,
            }
          : {
              eventName: '',
              category: 'Technical',
              venue: '',
              description: '',
              isActive: true,
            }
      )
    }
  }, [initialEvent, open, reset])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="font-display text-lg font-bold text-navy">
            {initialEvent ? 'Edit Event' : 'Create New Event'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSave)} className="mt-4 space-y-4">
          <FormField label="Event Name" required error={errors.eventName?.message}>
            <input type="text" placeholder="e.g., Paper Presentation – TechVista" className={inputClass} {...register('eventName')} />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category" required error={errors.category?.message}>
              <input type="text" placeholder="Technical / Non-Technical" className={inputClass} {...register('category')} />
            </FormField>
            <FormField label="Venue" required error={errors.venue?.message}>
              <input type="text" placeholder="e.g., VC Hall" className={inputClass} {...register('venue')} />
            </FormField>
          </div>

          <FormField label="Description" error={errors.description?.message}>
            <textarea rows={3} className={inputClass} {...register('description')} />
          </FormField>

          <label className="flex items-center gap-2.5 text-sm font-medium text-navy">
            <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-royal" {...register('isActive')} />
            Event is active and open for submissions
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="rounded-xl bg-royal px-5 py-2 text-sm font-semibold text-white hover:bg-royal-dark disabled:opacity-50">
              {loading ? 'Saving...' : initialEvent ? 'Update Event' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

