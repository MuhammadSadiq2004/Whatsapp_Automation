import { Schedule, ScheduleStatus } from './Schedule'

/**
 * markScheduleSent - Creates a NEW schedule object with status set to 'sent'
 * 
 * IMMUTABILITY: Does NOT modify the original schedule
 * Returns a NEW schedule object with only the status changed
 */
export function markScheduleSent(schedule: Schedule): Schedule {
  if (!schedule) {
    throw new Error('Schedule cannot be null or undefined')
  }

  if (schedule.status === 'sent') {
    console.warn('Schedule is already marked as sent')
    return schedule
  }

  // Create a NEW schedule object with only status changed
  const updatedSchedule = new Schedule(
    schedule.userEmail,
    schedule.message,         // Unchanged
    schedule.sendTime,        // Unchanged
    schedule.sendToType,      // Unchanged
    schedule.sendToJid,       // Unchanged
    schedule.sendToName,      // Unchanged
    schedule.attachmentUrl,   // Unchanged
    schedule.id               // Unchanged
  )

  // Only change the status
  updatedSchedule.status = 'sent'

  return updatedSchedule
}

/**
 * markScheduleFailed - Creates a NEW schedule with status 'failed'
 */
export function markScheduleFailed(schedule: Schedule): Schedule {
  if (!schedule) {
    throw new Error('Schedule cannot be null or undefined')
  }

  const updatedSchedule = new Schedule(
    schedule.userEmail,
    schedule.message,
    schedule.sendTime,
    schedule.sendToType,
    schedule.sendToJid,
    schedule.sendToName,
    schedule.attachmentUrl,
    schedule.id
  )

  updatedSchedule.status = 'failed'

  return updatedSchedule
}

/**
 * markSchedulePending - Creates a NEW schedule with status 'pending'
 */
export function markSchedulePending(schedule: Schedule): Schedule {
  if (!schedule) {
    throw new Error('Schedule cannot be null or undefined')
  }

  const updatedSchedule = new Schedule(
    schedule.userEmail,
    schedule.message,
    schedule.sendTime,
    schedule.sendToType,
    schedule.sendToJid,
    schedule.sendToName,
    schedule.attachmentUrl,
    schedule.id
  )

  updatedSchedule.status = 'pending'

  return updatedSchedule
}

/**
 * updateScheduleMessage - Creates a NEW schedule with updated message
 */
export function updateScheduleMessage(schedule: Schedule, newMessage: string): Schedule {
  if (!schedule) {
    throw new Error('Schedule cannot be null or undefined')
  }

  if (!newMessage || newMessage.trim().length === 0) {
    throw new Error('New message cannot be empty')
  }

  const updatedSchedule = new Schedule(
    schedule.userEmail,
    newMessage.trim(),        // Changed
    schedule.sendTime,
    schedule.sendToType,
    schedule.sendToJid,
    schedule.sendToName,
    schedule.attachmentUrl,
    schedule.id
  )

  updatedSchedule.status = schedule.status

  return updatedSchedule
}

/**
 * updateScheduleSendTime - Creates a NEW schedule with updated send time
 */
export function updateScheduleSendTime(schedule: Schedule, newSendTime: Date): Schedule {
  if (!schedule) {
    throw new Error('Schedule cannot be null or undefined')
  }

  if (!newSendTime || !(newSendTime instanceof Date) || isNaN(newSendTime.getTime())) {
    throw new Error('New send time must be a valid Date')
  }

  const updatedSchedule = new Schedule(
    schedule.userEmail,
    schedule.message,
    newSendTime,              // Changed
    schedule.sendToType,
    schedule.sendToJid,
    schedule.sendToName,
    schedule.attachmentUrl,
    schedule.id
  )

  updatedSchedule.status = schedule.status

  return updatedSchedule
}

// Demo function demonstrating immutability
export function demoScheduleMutation(): void {
  console.log('=== Schedule Mutation Demo (Q7) ===\n')
  console.log('Demonstrating IMMUTABILITY - original objects remain unchanged\n')
  
  // Create original schedule
  const original = new Schedule(
    'user@email.com',
    'Hello World',
    new Date(Date.now() + 3600000),
    'individual',
    '923001234567@s.whatsapp.net',
    'Test User'
  )
  original.id = 'schedule-123'
  
  console.log('Original Schedule:')
  console.log(`  ID: ${original.id}`)
  console.log(`  Status: ${original.status}`)
  console.log(`  Message: ${original.message}`)
  
  // Mark as sent (creates NEW object)
  const sentSchedule = markScheduleSent(original)
  
  console.log('\nAfter markScheduleSent():')
  console.log(`  Original Status: ${original.status} (UNCHANGED!)`)
  console.log(`  New Status: ${sentSchedule.status}`)
  console.log(`  Same object?: ${original === sentSchedule ? 'YES' : 'NO (different objects)'}`)
  
  // Update message (creates NEW object)
  const updatedMessage = updateScheduleMessage(original, 'Updated message!')
  
  console.log('\nAfter updateScheduleMessage():')
  console.log(`  Original Message: ${original.message} (UNCHANGED!)`)
  console.log(`  New Message: ${updatedMessage.message}`)
  console.log(`  Same object?: ${original === updatedMessage ? 'YES' : 'NO (different objects)'}`)
  
  // Mark as failed
  const failedSchedule = markScheduleFailed(original)
  
  console.log('\nAfter markScheduleFailed():')
  console.log(`  Original Status: ${original.status} (UNCHANGED!)`)
  console.log(`  New Status: ${failedSchedule.status}`)
  
  console.log('\n=== End Schedule Mutation Demo ===')
  console.log('\nKey Takeaway: All mutations create NEW objects, original is NEVER modified!')
}
