import { z } from 'zod'

export const participantSchema = z.object({
  registrationId: z
    .string()
    .trim()
    .min(3, 'Registration ID must be at least 3 characters.')
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Only letters, numbers, hyphens, and underscores allowed.'),
  participantName: z.string().trim().min(2, 'Participant name is required.').max(120),
  collegeName: z.string().trim().min(2, 'College name is required.').max(160),
  email: z.string().trim().email('Invalid email address.').optional().or(z.literal('')),
  teamId: z.string().trim().max(40).optional().or(z.literal('')),
})

