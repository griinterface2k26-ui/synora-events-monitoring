import { useEffect } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2, X } from 'lucide-react'
import { adminWinnerEditSchema } from '../../schemas/winnerSchema'
import { PRIZE_POSITIONS } from '../../utils/constants'
import { FormField, inputClass } from '../common/FormField'

export function WinnerEditModal({ open, winner, colleges = [], loading, onSave, onClose }) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(adminWinnerEditSchema),
    defaultValues: {
      participantName: '',
      registrationId: '',
      collegeName: '',
      prizePosition: 'First Prize',
      teamName: '',
      teamMembers: [],
      remarks: '',
      editReason: '',
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'teamMembers' })

  useEffect(() => {
    if (winner && open) {
      reset({
        participantName: winner.participantName || '',
        registrationId: winner.registrationId || '',
        collegeName: winner.collegeName || '',
        prizePosition: winner.prizePosition || 'First Prize',
        teamName: winner.teamName || '',
        teamMembers: winner.teamMembers || [],
        remarks: winner.remarks || '',
        editReason: '',
      })
    }
  }, [winner, open, reset])

  if (!open || !winner) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="font-display text-lg font-bold text-navy">Edit Winner Record</h3>
            <p className="text-xs text-slate-500">
              All administrative edits are logged to the immutable Audit Trail.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSave)} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Registration ID (Optional)" error={errors.registrationId?.message}>
              <input
                type="text"
                placeholder="Optional"
                className={`${inputClass} font-mono uppercase`}
                {...register('registrationId')}
              />
            </FormField>

            <FormField label="Prize Position" required error={errors.prizePosition?.message}>
              <select className={inputClass} {...register('prizePosition')}>
                {PRIZE_POSITIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Participant Name" required error={errors.participantName?.message}>
            <input type="text" className={inputClass} {...register('participantName')} />
          </FormField>

          <FormField label="College Name" required error={errors.collegeName?.message}>
            <input
              type="text"
              list="admin-edit-colleges"
              className={inputClass}
              {...register('collegeName')}
            />
            <datalist id="admin-edit-colleges">
              {colleges.map((c) => (
                <option key={c.id} value={c.collegeName} />
              ))}
            </datalist>
          </FormField>

          <FormField label="Team Name" error={errors.teamName?.message}>
            <input type="text" className={inputClass} {...register('teamName')} />
          </FormField>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-navy">Team Members</label>
              <button
                type="button"
                onClick={() => append({ name: '', registrationId: '' })}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-royal hover:bg-blue-50"
              >
                <Plus className="h-3.5 w-3.5" /> Add Member
              </button>
            </div>
            {fields.map((field, index) => (
              <div key={field.id} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Member name"
                  className={inputClass}
                  {...register(`teamMembers.${index}.name`)}
                />
                <input
                  type="text"
                  placeholder="Reg ID"
                  className={`${inputClass} max-w-[140px] font-mono uppercase`}
                  {...register(`teamMembers.${index}.registrationId`)}
                />
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="rounded-xl border border-slate-200 px-2.5 text-red-500 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <FormField label="Remarks" error={errors.remarks?.message}>
            <input type="text" className={inputClass} {...register('remarks')} />
          </FormField>

          <FormField
            label="Reason for Edit (Audit Log)"
            required
            error={errors.editReason?.message}
          >
            <input
              type="text"
              placeholder="e.g., Corrected spelling of participant name"
              className={inputClass}
              {...register('editReason')}
            />
          </FormField>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-royal px-5 py-2 text-sm font-semibold text-white hover:bg-royal-dark disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save & Log Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

