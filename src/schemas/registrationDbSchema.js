import { z } from 'zod'

export const studentRegistrationSchema = z.object({
  uniqueId: z
    .string()
    .trim()
    .max(40, 'Unique ID is too long.')
    .regex(/^[A-Za-z0-9_-]*$/, 'Unique ID can only contain letters, numbers, hyphens, or underscores.')
    .optional()
    .or(z.literal('')),
  timestamp: z.string().trim().max(60).optional().or(z.literal('')),
  studentName: z.string().trim().min(2, 'Full Name is required.').max(120),
  programme: z.string().trim().max(120).optional().or(z.literal('')),
  email: z.string().trim().email('Invalid email address.').optional().or(z.literal('')),
  phone: z.string().trim().max(25).optional().or(z.literal('')),
  collegeName: z.string().trim().min(2, 'College is required.').max(160),
  department: z.string().trim().max(120).optional().or(z.literal('')),
  year: z.string().trim().max(40).optional().or(z.literal('')),
  paymentDate: z.string().trim().max(40).optional().or(z.literal('')),
  transactionId: z.string().trim().max(80).optional().or(z.literal('')),
  eventName: z.string().trim().max(140).optional().or(z.literal('')),
  paymentProof: z.string().trim().max(400).optional().or(z.literal('')),
  teamName: z.string().trim().max(100).optional().or(z.literal('')),
})
