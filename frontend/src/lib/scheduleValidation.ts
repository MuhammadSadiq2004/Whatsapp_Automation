/**
 * Q4: Schedule Validation with Preconditions
 * Used by frontend forms and components
 */

/**
 * validateScheduleData - Pure validation function (Q4)
 * 
 * Preconditions checked:
 * 1. message must not be empty
 * 2. sendToJid must not be empty
 * 3. sendTime must be in the future
 * 
 * @returns { isValid: boolean, errors: string[] }
 */
export function validateScheduleData(data: {
  message?: string
  sendToJid?: string
  sendTime?: Date
}): { isValid: boolean; errors: string[] } {
  const errors: string[] = []

  // Precondition 1: Message required
  if (!data.message || data.message.trim().length === 0) {
    errors.push('Message is required')
  }

  // Precondition 2: Recipient required
  if (!data.sendToJid || data.sendToJid.trim().length === 0) {
    errors.push('Please select a recipient')
  }

  // Precondition 3: Send time required and in future
  if (!data.sendTime) {
    errors.push('Please select a send time')
  } else if (data.sendTime <= new Date()) {
    errors.push('Send time must be in the future')
  }

  return {
    isValid: errors.length === 0,
    errors
  }
}
