import { z } from 'zod'
import { PRIZE_POSITIONS } from '../utils/constants'
import { sanitizeText } from '../utils/crypto'

export const winnerSubmissionSchema = z
  .object({
    eventId: z.string().min(1, 'Please select an event.'),
    subEventId: z.string().min(1, 'Please select a sub-event.'),
    registrationId: z
      .string()
      .trim()
      .min(3, 'Registration ID must be at least 3 characters.')
      .max(40, 'Registration ID is too long.')
      .regex(/^[A-Za-z0-9_-]+$/, 'Registration ID can only contain letters, numbers, hyphens, or underscores.'),
    participantName: z
      .string()
      .trim()
      .min(2, 'Participant name must be at least 2 characters.')
      .max(120, 'Participant name is too long.'),
    collegeName: z
      .string()
      .trim()
      .min(2, 'College name is required.')
      .max(160, 'College name is too long.'),
    prizePosition: z.enum(PRIZE_POSITIONS, {
      errorMap: () => ({ message: 'Please select a valid prize position.' }),
    }),
    teamName: z.string().trim().max(100, 'Team name is too long.').optional().or(z.literal('')),
    teamMembers: z
      .array(
        z.object({
          name: z.string().trim().min(2, 'Member name must be at least 2 characters.').max(120),
          registrationId: z.string().trim().max(40).optional().or(z.literal('')),
        })
      )
      .optional()
      .default([]),
    coordinatorName: z
      .string()
      .trim()
      .min(2, 'Coordinator name is required.')
      .max(100, 'Coordinator name is too long.'),
    remarks: z.string().trim().max(300, 'Remarks cannot exceed 300 characters.').optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    const seenNames = new Set()
    const primaryName = sanitizeText(data.participantName).toLowerCase()
    if (primaryName) seenNames.add(primaryName)

    data.teamMembers.forEach((member, idx) => {
      const normalized = sanitizeText(member.name).toLowerCase()
      if (!normalized) return
      if (seenNames.has(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['teamMembers', idx, 'name'],
          message: 'Duplicate team member name.',
        })
      }
      seenNames.add(normalized)
    })
  })

export const pendingWinnerEditSchema = z
  .object({
    participantName: z.string().trim().min(2, 'Participant name is required.').max(120),
    registrationId: z
      .string()
      .trim()
      .min(3, 'Registration ID must be at least 3 characters.')
      .max(40)
      .regex(/^[A-Za-z0-9_-]+$/, 'Invalid Registration ID format.'),
    collegeName: z.string().trim().min(2, 'College name is required.').max(160),
    prizePosition: z.enum(PRIZE_POSITIONS),
    teamName: z.string().trim().max(100).optional().or(z.literal('')),
    teamMembers: z
      .array(
        z.object({
          name: z.string().trim().min(2, 'Member name must be at least 2 characters.').max(120),
          registrationId: z.string().trim().max(40).optional().or(z.literal('')),
        })
      )
      .optional()
      .default([]),
    remarks: z.string().trim().max(300).optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    const seen = new Set()
    const primary = sanitizeText(data.participantName).toLowerCase()
    if (primary) seen.add(primary)
    data.teamMembers.forEach((m, idx) => {
      const n = sanitizeText(m.name).toLowerCase()
      if (!n) return
      if (seen.has(n)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['teamMembers', idx, 'name'],
          message: 'Duplicate team member name.',
        })
      }
      seen.add(n)
    })
  })

export const adminWinnerEditSchema = z.object({
  participantName: z.string().trim().min(2, 'Participant name is required.').max(120),
  registrationId: z
    .string()
    .trim()
    .min(3, 'Registration ID is required.')
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Invalid Registration ID format.'),
  collegeName: z.string().trim().min(2, 'College name is required.').max(160),
  prizePosition: z.enum(PRIZE_POSITIONS),
  teamName: z.string().trim().max(100).optional().or(z.literal('')),
  teamMembers: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(120),
        registrationId: z.string().trim().max(40).optional().or(z.literal('')),
      })
    )
    .optional()
    .default([]),
  remarks: z.string().trim().max(300).optional().or(z.literal('')),
  editReason: z.string().trim().min(3, 'Please provide a brief reason for this edit.').max(200),
})

