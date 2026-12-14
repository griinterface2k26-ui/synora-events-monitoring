import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { X } from 'lucide-react'
import { participantSchema } from '../../schemas/participantSchema'
import { FormField, inputClass } from '../common/FormField'

export function ParticipantFormModal({ open, initialParticipant, colleges = [], loading, onSave, onClose }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(participantSchema),
    defaultValues: {
      registrationId: '',
      participantName: '',
      collegeName: '',
      email: '',
      teamId: '',
    },
  })

  useEffect(() => {
    if (open) {
      reset(
        initialParticipant
          ? {
              registrationId: initialParticipant.registrationId || '',
              participantName: initialParticipant.participantName || '',
              collegeName: initialParticipant.collegeName || '',
              email: initialParticipant.email || '',
              teamId: initialParticipant.teamId || '',
            }
          : {
              registrationId: '',
              participantName: '',
              collegeName: '',
              email: '',
              teamId: '',
            }
      )
    }
  }, [initialParticipant, open, reset])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="font-display text-lg font-bold text-navy">
            {initialParticipant ? 'Edit Participant' : 'Register Participant'}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSave)} className="mt-4 space-y-4">
          <FormField label="Registration ID" required error={errors.registrationId?.message}>
            <input
              type="text"
              placeholder="e.g., ICM26-101"
              disabled={Boolean(initialParticipant)}
              className={`${inputClass} font-mono uppercase`}
              {...register('registrationId')}
            />
          </FormField>

          <FormField label="Participant Name" required error={errors.participantName?.message}>
            <input type="text" placeholder="Full Name" className={inputClass} {...register('participantName')} />
          </FormField>

          <FormField label="College Name" required error={errors.collegeName?.message}>
            <input type="text" list="participant-colleges-list" placeholder="College Name" className={inputClass} {...register('collegeName')} />
            <datalist id="participant-colleges-list">
              {colleges.map((c) => (
                <option key={c.id} value={c.collegeName} />
              ))}
            </datalist>
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Email (Optional)" error={errors.email?.message}>
              <input type="email" placeholder="student@college.edu" className={inputClass} {...register('email')} />
            </FormField>
            <FormField label="Team ID (Optional)" error={errors.teamId?.message}>
              <input type="text" placeholder="Optional" className={inputClass} {...register('teamId')} />
            </FormField>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="rounded-xl bg-royal px-5 py-2 text-sm font-semibold text-white hover:bg-royal-dark disabled:opacity-50">
              {loading ? 'Saving...' : initialParticipant ? 'Update Participant' : 'Save Participant'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

