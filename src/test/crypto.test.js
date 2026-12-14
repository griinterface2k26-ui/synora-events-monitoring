import { describe, expect, it } from 'vitest'
import {
  buildParticipantLockId,
  buildWinnerSlotId,
  generateAccessCode,
  hashAccessCode,
  normalizeRegistrationId,
  sanitizeText,
} from '../utils/crypto'

describe('Crypto and Sanitization Utilities', () => {
  it('normalizes and hashes coordinator access codes deterministically', async () => {
    const h1 = await hashAccessCode('  ev-1234-abcd ')
    const h2 = await hashAccessCode('EV-1234-ABCD')
    expect(h1).toBe(h2)
    expect(h1).toHaveLength(64)
  })

  it('generates formatted access codes with prefix', () => {
    const code = generateAccessCode('EV')
    expect(code).toMatch(/^EV-[A-Z0-9]{4}-[A-Z0-9]{4}$/)
  })

  it('sanitizes angle brackets and normalizes registration IDs', () => {
    expect(sanitizeText('  <script>Arun   Kumar</script>  ')).toBe('scriptArun Kumar/script')
    expect(normalizeRegistrationId(' icm26-001! ')).toBe('ICM26-001')
  })

  it('builds deterministic uniqueness keys for prize slots and participants', () => {
    expect(buildWinnerSlotId('evt-quiz', 'sub-1', 'First Prize')).toBe(
      'evt-quiz__sub-1__first-prize'
    )
    expect(buildParticipantLockId('evt-quiz', 'sub-1', 'icm26-001')).toBe(
      'evt-quiz__sub-1__icm26-001'
    )
  })
})

