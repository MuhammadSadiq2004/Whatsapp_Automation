/**
 * Q18: Centralized Schedule Limits
 * No magic numbers in code - all limits defined here
 */

export const SCHEDULE_LIMITS = {
  MAX_MESSAGE_LENGTH: 4096,
  MIN_MESSAGE_LENGTH: 1,
  MIN_DELAY_SECONDS: 60,
  MAX_DELAY_DAYS: 365,
  MAX_RETRY_ATTEMPTS: 3,
  RETRY_DELAY_MS: 5000,
  MAX_SCHEDULES_PER_USER: 100,
  MAX_SCHEDULES_PER_DAY: 50,
  MAX_ATTACHMENT_SIZE_MB: 16,
  MAX_ATTACHMENT_SIZE_BYTES: 16 * 1024 * 1024,
  ALLOWED_ATTACHMENT_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'video/mp4'],
  MAX_BATCH_SIZE: 100,
  BATCH_DELAY_MS: 1000,
  MAX_MESSAGES_PER_MINUTE: 30,
  MAX_MESSAGES_PER_HOUR: 500
} as const

export type ScheduleLimits = typeof SCHEDULE_LIMITS

/**
 * Validate message against limits
 */
export function validateMessageLength(message: string): { isValid: boolean; error?: string } {
  if (!message || message.length < SCHEDULE_LIMITS.MIN_MESSAGE_LENGTH) {
    return { isValid: false, error: 'Message is too short' }
  }
  if (message.length > SCHEDULE_LIMITS.MAX_MESSAGE_LENGTH) {
    return { isValid: false, error: `Message exceeds ${SCHEDULE_LIMITS.MAX_MESSAGE_LENGTH} characters` }
  }
  return { isValid: true }
}

/**
 * Validate attachment against limits
 */
export function validateAttachment(file: { size: number; type: string }): { isValid: boolean; error?: string } {
  if (file.size > SCHEDULE_LIMITS.MAX_ATTACHMENT_SIZE_BYTES) {
    return { isValid: false, error: `File size exceeds ${SCHEDULE_LIMITS.MAX_ATTACHMENT_SIZE_MB}MB limit` }
  }
  if (!SCHEDULE_LIMITS.ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
    return { isValid: false, error: `File type "${file.type}" is not allowed` }
  }
  return { isValid: true }
}
