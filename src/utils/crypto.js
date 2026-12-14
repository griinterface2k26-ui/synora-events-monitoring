/**
 * Sanitize free-form text by collapsing extraneous whitespace and stripping angle brackets.
 */
export function sanitizeText(value = '') {
  return String(value)
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeRegistrationId(regId = '') {
  return sanitizeText(regId).toUpperCase().replace(/[^A-Z0-9_-]/g, '')
}

/**
 * Compute SHA-256 hex digest using Web Crypto API (works in modern browsers & Vitest/Node 22).
 */
export async function hashAccessCode(rawCode) {
  const normalized = sanitizeText(rawCode).toUpperCase()
  const encoder = new TextEncoder()
  const data = encoder.encode(normalized)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Generate a human-readable, high-entropy coordinator access code (e.g., EV-7K9P-M3X2).
 */
export function generateAccessCode(prefix = 'EV') {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const randomBytes = new Uint8Array(8)
  crypto.getRandomValues(randomBytes)
  const part1 = Array.from(randomBytes.slice(0, 4))
    .map((n) => alphabet[n % alphabet.length])
    .join('')
  const part2 = Array.from(randomBytes.slice(4, 8))
    .map((n) => alphabet[n % alphabet.length])
    .join('')
  return `${prefix}-${part1}-${part2}`
}

/**
 * Deterministic uniqueness document keys for atomic Firestore transactions.
 */
export function buildWinnerSlotId(eventId, subEventId, prizePosition) {
  const slug = `${eventId}__${subEventId}__${prizePosition}`
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '-')
  return slug
}

export function buildParticipantLockId(eventId, subEventId, registrationId) {
  const slug = `${eventId}__${subEventId}__${normalizeRegistrationId(registrationId)}`
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '-')
  return slug
}

