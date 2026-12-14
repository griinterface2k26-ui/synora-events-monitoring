import { useState } from 'react'
import { XCircle, X } from 'lucide-react'
import { FormField, inputClass } from '../common/FormField'

export function RejectWinnerModal({ open, winner, loading, onConfirm, onClose }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  if (!open || !winner) return null

  const handleSubmit = (e) => {
    e.preventDefault()
    if (reason.trim().length < 3) {
      setError('Please enter a rejection reason (at least 3 characters).')
      return
    }
    setError('')
    onConfirm(reason.trim())
    setReason('')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5 text-red-600">
            <XCircle className="h-5 w-5" />
            <h3 className="font-display text-lg font-bold text-navy">Reject Winner Entry</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-sm text-slate-600">
          Rejecting <strong>{winner.participantName}</strong> ({winner.prizePosition} –{' '}
          {winner.subEventName}). The record will stay in history with your reason and free the prize slot.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <FormField label="Rejection Reason" required error={error}>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Incorrect registration ID or participant disqualified"
              className={inputClass}
            />
          </FormField>

          <div className="flex justify-end gap-3">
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
              className="rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {loading ? 'Rejecting...' : 'Confirm Rejection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

