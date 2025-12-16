import { Schedule } from './Schedule'

/**
 * sendScheduledMessage - Sends a scheduled message with error checking
 * Q13: Demonstrates error checking and debugging
 * 
 * Error conditions:
 * 1. Schedule is null or undefined
 * 2. Schedule sendToJid (recipient) is empty
 * 3. Schedule status is already "sent"
 * 4. Schedule message is empty
 */
export function sendScheduledMessage(schedule: Schedule): void {
  console.log('[sendScheduledMessage] Starting send process')
  console.log('[sendScheduledMessage] Schedule ID:', schedule?.id || 'undefined')

  // Check 1: Validate schedule exists
  if (!schedule) {
    console.error('[sendScheduledMessage] ERROR: Schedule is null or undefined')
    throw new Error('Schedule cannot be null or undefined')
  }

  // Check 2: Validate recipient is not empty
  console.log('[sendScheduledMessage] Checking recipient...')
  console.log('[sendScheduledMessage] sendToJid:', schedule.sendToJid)
  
  if (!schedule.sendToJid || schedule.sendToJid.trim().length === 0) {
    console.error('[sendScheduledMessage] ERROR: Recipient (sendToJid) is empty')
    console.error('[sendScheduledMessage] Schedule details:', {
      id: schedule.id,
      sendToJid: schedule.sendToJid,
      sendToType: schedule.sendToType
    })
    throw new Error('Cannot send: recipient is empty')
  }
  console.log('[sendScheduledMessage] ✓ Recipient is valid')

  // Check 3: Validate status is not already "sent"
  console.log('[sendScheduledMessage] Checking status...')
  console.log('[sendScheduledMessage] Current status:', schedule.status)
  
  if (schedule.status === 'sent') {
    console.error('[sendScheduledMessage] ERROR: Schedule already sent')
    console.error('[sendScheduledMessage] Cannot resend a message that was already sent')
    throw new Error('Cannot send: message has already been sent')
  }
  console.log('[sendScheduledMessage] ✓ Status is valid (not already sent)')

  // Check 4: Validate message is not empty
  console.log('[sendScheduledMessage] Checking message...')
  if (!schedule.message || schedule.message.trim().length === 0) {
    console.error('[sendScheduledMessage] ERROR: Message is empty')
    throw new Error('Cannot send: message is empty')
  }
  console.log('[sendScheduledMessage] ✓ Message is valid')

  // All checks passed - simulate sending
  console.log('[sendScheduledMessage] All checks passed!')
  console.log('[sendScheduledMessage] Sending to:', schedule.sendToJid)
  console.log('[sendScheduledMessage] Message:', schedule.message.substring(0, 50) + '...')
  
  // Update status (Note: In real code, this would be after successful API call)
  schedule.status = 'sent'
  
  console.log('[sendScheduledMessage] SUCCESS: Message sent')
  console.log('[sendScheduledMessage] Final status:', schedule.status)
}

/**
 * sendScheduledMessageSafe - Safe version that returns result object instead of throwing
 */
export function sendScheduledMessageSafe(schedule: Schedule): {
  success: boolean
  error?: string
  schedule?: Schedule
} {
  try {
    sendScheduledMessage(schedule)
    return { success: true, schedule }
  } catch (error) {
    return {
      success: false,
      error: (error as Error).message
    }
  }
}

/**
 * validateScheduleForSending - Pre-send validation check
 */
export function validateScheduleForSending(schedule: Schedule): {
  isValid: boolean
  errors: string[]
} {
  const errors: string[] = []

  if (!schedule) {
    errors.push('Schedule is null or undefined')
    return { isValid: false, errors }
  }

  if (!schedule.sendToJid || schedule.sendToJid.trim().length === 0) {
    errors.push('Recipient (sendToJid) is empty')
  }

  if (schedule.status === 'sent') {
    errors.push('Schedule has already been sent')
  }

  if (!schedule.message || schedule.message.trim().length === 0) {
    errors.push('Message is empty')
  }

  return {
    isValid: errors.length === 0,
    errors
  }
}

// Demo function
export function demoScheduleSender(): void {
  console.log('=== Schedule Sender Demo (Q13) ===\n')
  
  // Test 1: Valid schedule
  console.log('--- Test 1: Valid Schedule ---')
  const validSchedule = new Schedule(
    'user@test.com',
    'Hello World!',
    new Date(Date.now() + 3600000),
    'individual',
    '923001234567@s.whatsapp.net',
    'Test User'
  )
  validSchedule.id = 'schedule-1'
  
  try {
    sendScheduledMessage(validSchedule)
    console.log('✓ Sent successfully\n')
  } catch (error) {
    console.error('✗ Error:', (error as Error).message, '\n')
  }
  
  // Test 2: Empty recipient
  console.log('--- Test 2: Empty Recipient (should fail) ---')
  const noRecipient = new Schedule(
    'user@test.com',
    'Test message',
    new Date(Date.now() + 3600000),
    'individual',
    '', // Empty recipient
    'Test User'
  )
  noRecipient.id = 'schedule-2'
  
  try {
    sendScheduledMessage(noRecipient)
    console.log('✗ Should have thrown error\n')
  } catch (error) {
    console.log('✓ Correctly rejected:', (error as Error).message, '\n')
  }
  
  // Test 3: Already sent
  console.log('--- Test 3: Already Sent (should fail) ---')
  const alreadySent = new Schedule(
    'user@test.com',
    'Test message',
    new Date(Date.now() + 3600000),
    'individual',
    '923001234567@s.whatsapp.net'
  )
  alreadySent.id = 'schedule-3'
  alreadySent.status = 'sent'
  
  try {
    sendScheduledMessage(alreadySent)
    console.log('✗ Should have thrown error\n')
  } catch (error) {
    console.log('✓ Correctly rejected:', (error as Error).message, '\n')
  }
  
  // Test 4: Using safe version
  console.log('--- Test 4: Safe Version ---')
  const result = sendScheduledMessageSafe(noRecipient)
  console.log('Result:', result.success ? 'Success' : `Failed: ${result.error}`)
  
  console.log('\n=== End Schedule Sender Demo ===')
}
