import { z } from 'zod'
import { EVENT_STATUS_OPTIONS } from '../utils/constants'

export const settingsSchema = z.object({
  eventTitle: z.string().trim().min(2, 'Event title is required.').max(120),
  collegeName: z.string().trim().min(2, 'College/host name is required.').max(160),
  eventDate: z.string().trim().min(4, 'Event date is required.').max(40),
  logoUrl: z
    .string()
    .trim()
    .refine((val) => !val || /^https?:\/\//i.test(val) || val.startsWith('/'), {
      message: 'Logo URL must start with https://, http://, or /',
    })
    .optional()
    .or(z.literal('')),
  eventStatus: z.enum(EVENT_STATUS_OPTIONS),
  liveRotationSeconds: z.coerce.number().int().min(5).max(120),
  showSampleBadge: z.boolean().default(true),
})

