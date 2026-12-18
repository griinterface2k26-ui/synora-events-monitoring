import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { RefreshCw, X } from 'lucide-react'
import { studentRegistrationSchema } from '../../schemas/registrationDbSchema'
import { generateStudentUniqueId } from '../../services/registrationDbService'
import { FormField, inputClass } from '../common/FormField'

export function StudentFormModal({
  open,
  initialStudent,
  events = [],
  existingIds = new Set(),
  loading,
  onSave,
  onClose,
}) {
  const {
    register,
    setValue,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(studentRegistrationSchema),
    defaultValues: {
      uniqueId: '',
      studentName: '',
      programme: '',
      email: '',
      phone: '',
      collegeName: '',
      department: '',
      year: '',
      paymentDate: '',
      transactionId: '',
      eventName: '',
      paymentProof: '',
      teamName: '',
    },
  })

  useEffect(() => {
    if (open) {
      reset(
        initialStudent
          ? {
              uniqueId: initialStudent.uniqueId || initialStudent.id || '',
              studentName: initialStudent.studentName || '',
              programme: initialStudent.programme || '',
              email: initialStudent.email || '',
              phone: initialStudent.phone || '',
              collegeName: initialStudent.collegeName || '',
              department: initialStudent.department || '',
              year: initialStudent.year || '',
              paymentDate: initialStudent.paymentDate || '',
              transactionId: initialStudent.transactionId || '',
              eventName: initialStudent.eventName || '',
              paymentProof: initialStudent.paymentProof || '',
              teamName: initialStudent.teamName || '',
            }
          : {
              uniqueId: generateStudentUniqueId(new Set(existingIds)),
              studentName: '',
              programme: '',
              email: '',
              phone: '',
              collegeName: '',
              department: '',
              year: '',
              paymentDate: '',
              transactionId: '',
              eventName: '',
              paymentProof: '',
              teamName: '',
            }
      )
    }
  }, [initialStudent, open, reset, existingIds])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="font-display text-lg font-bold text-navy">
              {initialStudent ? 'Update Student Record' : 'Add Student to Registration Database'}
            </h3>
            <p className="text-xs text-slate-500">
              {initialStudent
                ? 'Updating this student will automatically log the change to the Updated Records Sheet.'
                : 'Each student receives a unique ID usable in the Coordinator Entry Portal.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSave)} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Unique ID"
              error={errors.uniqueId?.message}
              hint="Auto-generated unique ID (locked after creation)."
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={Boolean(initialStudent)}
                  className={`${inputClass} font-mono uppercase`}
                  {...register('uniqueId')}
                />
                {!initialStudent && (
                  <button
                    type="button"
                    onClick={() =>
                      setValue('uniqueId', generateStudentUniqueId(new Set(existingIds)), {
                        shouldValidate: true,
                      })
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-navy hover:bg-slate-50"
                    title="Generate new Unique ID"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </FormField>

            <FormField label="Full Name" required error={errors.studentName?.message}>
              <input type="text" placeholder="Full Name" className={inputClass} {...register('studentName')} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="College" required error={errors.collegeName?.message}>
              <input type="text" placeholder="College / University Name" className={inputClass} {...register('collegeName')} />
            </FormField>

            <FormField label="Programme" error={errors.programme?.message}>
              <input type="text" placeholder="e.g., B.Sc. (CS / IT / AI / DS)" className={inputClass} {...register('programme')} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Department" error={errors.department?.message}>
              <input type="text" placeholder="e.g., Computer Science" className={inputClass} {...register('department')} />
            </FormField>

            <FormField label="Year" error={errors.year?.message}>
              <input type="text" placeholder="e.g., Final Year" className={inputClass} {...register('year')} />
            </FormField>

            <FormField label="Event" error={errors.eventName?.message}>
              <input
                type="text"
                list="reg-db-events-list"
                placeholder="Registered Event"
                className={inputClass}
                {...register('eventName')}
              />
              <datalist id="reg-db-events-list">
                {events.map((ev) => (
                  <option key={ev.id} value={ev.eventName} />
                ))}
              </datalist>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Phone" error={errors.phone?.message}>
              <input type="text" placeholder="10-digit mobile" className={inputClass} {...register('phone')} />
            </FormField>
            <FormField label="Email" error={errors.email?.message}>
              <input type="email" placeholder="student@gmail.com" className={inputClass} {...register('email')} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Payment Date" error={errors.paymentDate?.message}>
              <input type="text" placeholder="YYYY-MM-DD" className={inputClass} {...register('paymentDate')} />
            </FormField>
            <FormField label="Transaction ID" error={errors.transactionId?.message}>
              <input type="text" placeholder="UPI / Payment Ref" className={`${inputClass} font-mono`} {...register('transactionId')} />
            </FormField>
            <FormField label="Team Name (Optional)" error={errors.teamName?.message}>
              <input type="text" placeholder="If team event" className={inputClass} {...register('teamName')} />
            </FormField>
          </div>

          <FormField label="Payment Proof URL (Optional)" error={errors.paymentProof?.message}>
            <input type="text" placeholder="https://drive.google.com/..." className={inputClass} {...register('paymentProof')} />
          </FormField>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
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
              {loading ? 'Saving...' : initialStudent ? 'Update & Log to Updated Sheet' : 'Save Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
