/**
 * Schedule Mutation Functions - Immutable Updates (Q7)
 */

const { Schedule } = require('./Schedule');

/**
 * markScheduleSent - Creates a NEW schedule object with status set to 'sent'
 * IMMUTABILITY: Does NOT modify the original schedule
 */
function markScheduleSent(schedule) {
  if (!schedule) {
    throw new Error('Schedule cannot be null or undefined');
  }

  if (schedule.status === 'sent') {
    console.warn('Schedule is already marked as sent');
    return schedule;
  }

  // Create a NEW schedule object
  const updatedSchedule = new Schedule(
    schedule.userEmail,
    schedule.message,
    schedule.sendTime,
    schedule.sendToType,
    schedule.sendToJid,
    schedule.sendToName,
    schedule.attachmentUrl,
    schedule.id
  );

  updatedSchedule.status = 'sent';

  return updatedSchedule;
}

/**
 * markScheduleFailed - Creates a NEW schedule with status 'failed'
 */
function markScheduleFailed(schedule) {
  if (!schedule) {
    throw new Error('Schedule cannot be null or undefined');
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
  );

  updatedSchedule.status = 'failed';

  return updatedSchedule;
}

/**
 * markSchedulePending - Creates a NEW schedule with status 'pending'
 */
function markSchedulePending(schedule) {
  if (!schedule) {
    throw new Error('Schedule cannot be null or undefined');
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
  );

  updatedSchedule.status = 'pending';

  return updatedSchedule;
}

/**
 * updateScheduleMessage - Creates a NEW schedule with updated message
 */
function updateScheduleMessage(schedule, newMessage) {
  if (!schedule) {
    throw new Error('Schedule cannot be null or undefined');
  }

  if (!newMessage || newMessage.trim().length === 0) {
    throw new Error('New message cannot be empty');
  }

  const updatedSchedule = new Schedule(
    schedule.userEmail,
    newMessage.trim(),
    schedule.sendTime,
    schedule.sendToType,
    schedule.sendToJid,
    schedule.sendToName,
    schedule.attachmentUrl,
    schedule.id
  );

  updatedSchedule.status = schedule.status;

  return updatedSchedule;
}

// Demo function
function demoScheduleMutation() {
  console.log('=== Schedule Mutation Demo (Q7) ===\n');
  console.log('Demonstrating IMMUTABILITY\n');
  
  const original = new Schedule(
    'user@email.com',
    'Hello World',
    new Date(Date.now() + 3600000),
    'individual',
    '923001234567@s.whatsapp.net',
    'Test User'
  );
  original.id = 'schedule-123';
  
  console.log('Original Schedule:');
  console.log(`  ID: ${original.id}`);
  console.log(`  Status: ${original.status}`);
  
  const sentSchedule = markScheduleSent(original);
  
  console.log('\nAfter markScheduleSent():');
  console.log(`  Original Status: ${original.status} (UNCHANGED!)`);
  console.log(`  New Status: ${sentSchedule.status}`);
  console.log(`  Same object?: ${original === sentSchedule ? 'YES' : 'NO (different objects)'}`);
  
  console.log('\n=== End Schedule Mutation Demo ===');
}

module.exports = {
  markScheduleSent,
  markScheduleFailed,
  markSchedulePending,
  updateScheduleMessage,
  demoScheduleMutation
};
