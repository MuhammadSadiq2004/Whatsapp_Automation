/**
 * Schedule Validation with Preconditions (Q4)
 */

const { Schedule, ScheduleStorage } = require('./Schedule');

/**
 * createSchedule - Creates a scheduled message with precondition checks
 * 
 * Preconditions:
 * 1. message must not be empty
 * 2. sendToJid must not be empty
 * 3. sendTime must be in the future
 * 
 * Postconditions:
 * 1. Schedule status is 'pending'
 * 2. Schedule is saved to storage (if provided)
 * 3. Returns the created schedule object
 */
function createSchedule(userEmail, message, sendTime, sendToType, sendToJid, sendToName = null, attachmentUrl = null, storage = null) {
  console.log('[createSchedule] Checking preconditions...');
  
  // Precondition 1: Message must not be empty
  if (!message || message.trim().length === 0) {
    console.error('[createSchedule] PRECONDITION FAILED: message is empty');
    throw new Error('Precondition failed: message must not be empty');
  }
  console.log('[createSchedule] ✓ Precondition 1: message is not empty');

  // Precondition 2: Recipient must not be empty
  if (!sendToJid || sendToJid.trim().length === 0) {
    console.error('[createSchedule] PRECONDITION FAILED: sendToJid is empty');
    throw new Error('Precondition failed: sendToJid (recipient) must not be empty');
  }
  console.log('[createSchedule] ✓ Precondition 2: sendToJid is not empty');

  // Precondition 3: Send time must be in the future
  const now = new Date();
  const scheduledTime = sendTime instanceof Date ? sendTime : new Date(sendTime);
  if (!scheduledTime || scheduledTime <= now) {
    console.error('[createSchedule] PRECONDITION FAILED: sendTime is not in the future');
    throw new Error('Precondition failed: sendTime must be in the future');
  }
  console.log('[createSchedule] ✓ Precondition 3: sendTime is in the future');

  // Additional validation
  if (!userEmail || userEmail.trim().length === 0) {
    console.error('[createSchedule] PRECONDITION FAILED: userEmail is empty');
    throw new Error('Precondition failed: userEmail must not be empty');
  }

  // Create the schedule
  const schedule = new Schedule(
    userEmail,
    message.trim(),
    scheduledTime,
    sendToType,
    sendToJid,
    sendToName,
    attachmentUrl
  );

  // Postcondition check: status should be 'pending'
  if (schedule.status !== 'pending') {
    throw new Error('Postcondition failed: new schedule should have pending status');
  }
  console.log('[createSchedule] ✓ Postcondition 1: status is pending');

  // Save to storage if provided
  if (storage) {
    storage.save(schedule);
    console.log('[createSchedule] ✓ Postcondition 2: saved to storage');
  }

  console.log('[createSchedule] ✓ Postcondition 3: returning schedule');
  return schedule;
}

/**
 * validateScheduleData - Pure validation function
 */
function validateScheduleData(data) {
  const errors = [];

  if (!data.message || data.message.trim().length === 0) {
    errors.push('Message is required');
  }

  if (!data.sendToJid || data.sendToJid.trim().length === 0) {
    errors.push('Recipient (JID) is required');
  }

  if (!data.sendTime) {
    errors.push('Send time is required');
  } else {
    const sendTime = data.sendTime instanceof Date ? data.sendTime : new Date(data.sendTime);
    if (sendTime <= new Date()) {
      errors.push('Send time must be in the future');
    }
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

// Demo function
function demoScheduleValidation() {
  console.log('=== Schedule Validation Demo (Q4) ===\n');
  
  // Test 1: Valid schedule
  console.log('--- Test 1: Valid Schedule ---');
  try {
    const schedule = createSchedule(
      'user@test.com',
      'Hello World!',
      new Date(Date.now() + 3600000),
      'individual',
      '923001234567@s.whatsapp.net',
      'Test User'
    );
    console.log('✓ Created schedule:', schedule.id, '\n');
  } catch (error) {
    console.error('✗ Unexpected error:', error.message, '\n');
  }
  
  // Test 2: Empty message
  console.log('--- Test 2: Empty Message (should fail) ---');
  try {
    createSchedule('user@test.com', '', new Date(Date.now() + 3600000), 'individual', '123@s.whatsapp.net');
    console.error('✗ Should have thrown error\n');
  } catch (error) {
    console.log('✓ Correctly rejected:', error.message, '\n');
  }
  
  // Test 3: Past time
  console.log('--- Test 3: Past Time (should fail) ---');
  try {
    createSchedule('user@test.com', 'Test', new Date(Date.now() - 3600000), 'individual', '123@s.whatsapp.net');
    console.error('✗ Should have thrown error\n');
  } catch (error) {
    console.log('✓ Correctly rejected:', error.message, '\n');
  }
  
  console.log('=== End Schedule Validation Demo ===');
}

module.exports = {
  createSchedule,
  validateScheduleData,
  demoScheduleValidation
};
