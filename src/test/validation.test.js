import { describe, expect, it } from 'vitest'
import { adminWinnerEditSchema, winnerSubmissionSchema } from '../schemas/winnerSchema'
import { eventSchema } from '../schemas/eventSchema'

describe('EventSync Validation Schemas', () => {
  const validPayload = {
    eventId: 'evt-prompt-engineering',
    subEventId: 'sub-promptx-level-1',
    registrationId: 'ICM26-001',
    participantName: 'Arun Kumar',
    collegeName: 'ABC College',
    prizePosition: 'First Prize',
    teamName: '',
    teamMembers: [],
    coordinatorName: 'Meena R',
    remarks: '',
  }

  it('accepts a valid individual winner submission (including optional blank registrationId)', () => {
    const parsed = winnerSubmissionSchema.safeParse(validPayload)
    expect(parsed.success).toBe(true)

    const withoutRegId = winnerSubmissionSchema.safeParse({
      ...validPayload,
      registrationId: '',
    })
    expect(withoutRegId.success).toBe(true)
  })

  it('rejects empty participant names and invalid registration IDs', () => {
    const parsed = winnerSubmissionSchema.safeParse({
      ...validPayload,
      participantName: ' ',
      registrationId: 'ID WITH SPACES!',
    })
    expect(parsed.success).toBe(false)
    const fields = parsed.error.issues.map((i) => i.path[0])
    expect(fields).toContain('participantName')
    expect(fields).toContain('registrationId')
  })

  it('rejects duplicate team member names (case-insensitive)', () => {
    const parsed = winnerSubmissionSchema.safeParse({
      ...validPayload,
      teamName: 'ByteForce',
      teamMembers: [
        { name: 'Priya S', registrationId: 'ICM26-002' },
        { name: 'priya s', registrationId: 'ICM26-003' },
      ],
    })
    expect(parsed.success).toBe(false)
    expect(parsed.error.issues.some((i) => i.message.includes('Duplicate team member'))).toBe(true)
  })

  it('enforces maximum 10 team members', () => {
    const elevenMembers = Array.from({ length: 11 }, (_, i) => ({
      name: `Member ${i + 1}`,
      registrationId: '',
    }))
    const parsed = winnerSubmissionSchema.safeParse({
      ...validPayload,
      teamMembers: elevenMembers,
    })
    expect(parsed.success).toBe(false)
  })

  it('requires an audit edit reason when admins edit a winner record', () => {
    const missingReason = adminWinnerEditSchema.safeParse({
      participantName: 'Arun Kumar',
      registrationId: 'ICM26-001',
      collegeName: 'ABC College',
      prizePosition: 'First Prize',
      editReason: '',
    })
    expect(missingReason.success).toBe(false)

    const withReason = adminWinnerEditSchema.safeParse({
      participantName: 'Arun Kumar',
      registrationId: 'ICM26-001',
      collegeName: 'ABC College',
      prizePosition: 'First Prize',
      editReason: 'Corrected spelling from registration form',
    })
    expect(withReason.success).toBe(true)
  })

  it('validates event creation fields', () => {
    expect(
      eventSchema.safeParse({
        eventName: 'Paper Presentation – TechVista',
        category: 'Technical',
        venue: 'VC Hall',
        description: '',
        isActive: true,
      }).success
    ).toBe(true)
  })
})

