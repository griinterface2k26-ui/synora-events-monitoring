export function toJsDate(value) {
  if (!value) return null
  if (typeof value?.toDate === 'function') return value.toDate()
  if (value instanceof Date) return value
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export function formatDateTime(value) {
  const date = toJsDate(value)
  if (!date) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function formatDateOnly(value) {
  const date = toJsDate(value)
  if (!date) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
  }).format(date)
}

export function formatPrizeRank(prizePosition = '') {
  const lower = prizePosition.toLowerCase()
  if (lower.includes('first') || lower.includes('1st')) return 1
  if (lower.includes('second') || lower.includes('2nd')) return 2
  if (lower.includes('third') || lower.includes('3rd')) return 3
  return 4
}

export function slugifyId(text = '') {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

