import { z } from 'zod'

export const coordinatorSchema = z.object({
  label: z.string().trim().min(2, 'Coordinator label/name is required.').max(100),
  assignedEventIds: z.array(z.string()).min(1, 'Assign at least one event.'),
  assignedSubEventIds: z.array(z.string()).optional().default([]),
  accessCode: z
    .string()
    .trim()
    .min(6, 'Access code must be at least 6 characters.')
    .max(32)
    .optional()
    .or(z.literal('')),
  isActive: z.boolean().default(true),
})

