import { z } from 'zod'
import { PRIZE_POSITIONS } from '../utils/constants'

export const eventSchema = z.object({
  eventName: z.string().trim().min(2, 'Event name is required.').max(120),
  category: z.string().trim().min(2, 'Category is required.').max(80),
  venue: z.string().trim().min(2, 'Venue is required.').max(120),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
})

export const subEventSchema = z.object({
  eventId: z.string().min(1, 'Parent event is required.'),
  subEventName: z.string().trim().min(2, 'Sub-event name is required.').max(140),
  venue: z.string().trim().min(2, 'Venue is required.').max(120),
  prizeConfiguration: z
    .array(z.enum(PRIZE_POSITIONS))
    .min(1, 'Select at least one prize position.'),
  isTeamEvent: z.boolean().default(false),
  isActive: z.boolean().default(true),
})

