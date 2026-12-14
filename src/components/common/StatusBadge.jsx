import { WINNER_STATUS } from '../../utils/constants'

const STATUS_STYLES = {
  [WINNER_STATUS.PENDING]: 'bg-amber-50 text-amber-700 border-amber-200',
  [WINNER_STATUS.APPROVED]: 'bg-blue-50 text-blue-700 border-blue-200',
  [WINNER_STATUS.PUBLISHED]: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  [WINNER_STATUS.REJECTED]: 'bg-red-50 text-red-700 border-red-200',
}

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === WINNER_STATUS.PUBLISHED
            ? 'bg-emerald-500'
            : status === WINNER_STATUS.APPROVED
              ? 'bg-blue-500'
              : status === WINNER_STATUS.PENDING
                ? 'bg-amber-500'
                : 'bg-red-500'
        }`}
      />
      {status}
    </span>
  )
}

export function PrizeBadge({ prize }) {
  const lower = (prize || '').toLowerCase()
  let style = 'bg-slate-100 text-slate-700 border-slate-200'
  if (lower.includes('first')) {
    style = 'bg-amber-50 text-amber-800 border-amber-300'
  } else if (lower.includes('second')) {
    style = 'bg-slate-100 text-slate-700 border-slate-300'
  } else if (lower.includes('third')) {
    style = 'bg-orange-50 text-orange-800 border-orange-200'
  }
  return (
    <span className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${style}`}>
      {prize}
    </span>
  )
}

