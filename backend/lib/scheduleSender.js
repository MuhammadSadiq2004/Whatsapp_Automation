/**
 * Schedule Sender with Error Checking (Q13, Q14)
 */

const { Schedule } = require('./Schedule');

/**
 * sendScheduledMessage - Sends a scheduled message with error checking
 * Q13: Error checking and debugging
 */
function sendScheduledMessage(schedule) {
  console.log('[sendScheduledMessage] Starting send process');
  console.log('[sendScheduledMessage] Schedule ID:', schedule?.id || 'undefined');

  // Check 1: Validate schedule exists
  if (!schedule) {
    console.error('[sendScheduledMessage] ERROR: Schedule is null or undefined');
    throw new Error('Schedule cannot be null or undefined');
  }

  // Check 2: Validate recipient is not empty
  console.log('[sendScheduledMessage] Checking recipient...');
  console.log('[sendScheduledMessage] sendToJid:', schedule.sendToJid);
  
  if (!schedule.sendToJid || schedule.sendToJid.trim().length === 0) {
    console.error('[sendScheduledMessage] ERROR: Recipient (sendToJid) is empty');
    throw new Error('Cannot send: recipient is empty');
  }
  console.log('[sendScheduledMessage] ✓ Recipient is valid');

  // Check 3: Validate status is not already "sent"
  console.log('[sendScheduledMessage] Checking status...');
  console.log('[sendScheduledMessage] Current status:', schedule.status);
  
  if (schedule.status === 'sent') {
    console.error('[sendScheduledMessage] ERROR: Schedule already sent');
    throw new Error('Cannot send: message has already been sent');
  }
  console.log('[sendScheduledMessage] ✓ Status is valid');

  // Check 4: Validate message is not empty
  if (!schedule.message || schedule.message.trim().length === 0) {
    console.error('[sendScheduledMessage] ERROR: Message is empty');
    throw new Error('Cannot send: message is empty');
  }
  console.log('[sendScheduledMessage] ✓ Message is valid');

  // All checks passed
  console.log('[sendScheduledMessage] Sending to:', schedule.sendToJid);
  
  schedule.status = 'sent';
  
  console.log('[sendScheduledMessage] SUCCESS: Message sent');
  console.log('[sendScheduledMessage] Final status:', schedule.status);
}

/**
 * sendScheduledMessageSafe - Safe version that returns result object
 */
function sendScheduledMessageSafe(schedule) {
  try {
    sendScheduledMessage(schedule);
    return { success: true, schedule };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * sendScheduledMessageWithLogging - Detailed step-by-step logging (Q14)
 */
async function sendScheduledMessageWithLogging(schedule) {
  const steps = [];
  const startTime = Date.now();
  
  // Step 1: Validating
  steps.push('[Step 1/5] Validating schedule...');
  console.log('[Step 1/5] Validating schedule...');
  console.log(`  Schedule ID: ${schedule?.id || 'undefined'}`);
  
  if (!schedule) {
    const error = 'Schedule is null or undefined';
    steps.push(`[Step 1/5] FAILED: ${error}`);
    return { success: false, steps, error };
  }
  
  if (!schedule.sendToJid || schedule.sendToJid.trim().length === 0) {
    const error = 'No recipient specified';
    steps.push(`[Step 1/5] FAILED: ${error}`);
    return { success: false, steps, error };
  }
  
  if (schedule.status === 'sent') {
    const error = 'Schedule already sent';
    steps.push(`[Step 1/5] FAILED: ${error}`);
    return { success: false, steps, error };
  }
  
  steps.push('[Step 1/5] PASSED');
  console.log('[Step 1/5] PASSED');
  
  // Step 2: Preparing
  steps.push('[Step 2/5] Preparing message...');
  console.log('[Step 2/5] Preparing message...');
  await new Promise(resolve => setTimeout(resolve, 50));
  steps.push('[Step 2/5] PASSED');
  console.log('[Step 2/5] PASSED');
  
  // Step 3: Connecting
  steps.push('[Step 3/5] Connecting to WhatsApp API...');
  console.log('[Step 3/5] Connecting to WhatsApp API...');
  await new Promise(resolve => setTimeout(resolve, 100));
  steps.push('[Step 3/5] PASSED');
  console.log('[Step 3/5] PASSED');
  
  // Step 4: Sending
  steps.push('[Step 4/5] Sending message...');
  console.log('[Step 4/5] Sending message...');
  console.log(`  To: ${schedule.sendToJid}`);
  await new Promise(resolve => setTimeout(resolve, 100));
  steps.push('[Step 4/5] COMPLETED');
  console.log('[Step 4/5] COMPLETED');
  
  // Step 5: Finalizing
  const duration = Date.now() - startTime;
  steps.push(`[Step 5/5] Finalizing... Duration: ${duration}ms`);
  console.log(`[Step 5/5] DONE - Duration: ${duration}ms`);
  
  schedule.status = 'sent';
  
  return { success: true, steps };
}

/**
 * validateScheduleForSending - Pre-send validation
 */
function validateScheduleForSending(schedule) {
  const errors = [];

  if (!schedule) {
    errors.push('Schedule is null or undefined');
    return { isValid: false, errors };
  }

  if (!schedule.sendToJid || schedule.sendToJid.trim().length === 0) {
    errors.push('Recipient (sendToJid) is empty');
  }

  if (schedule.status === 'sent') {
    errors.push('Schedule has already been sent');
  }

  if (!schedule.message || schedule.message.trim().length === 0) {
    errors.push('Message is empty');
  }

  return { isValid: errors.length === 0, errors };
}

// Demo function
function demoScheduleSender() {
  console.log('=== Schedule Sender Demo (Q13) ===\n');
  
  // Test 1: Valid schedule
  console.log('--- Test 1: Valid Schedule ---');
  const validSchedule = new Schedule(
    'user@test.com',
    'Hello World!',
    new Date(Date.now() + 3600000),
    'individual',
    '923001234567@s.whatsapp.net'
  );
  validSchedule.id = 'schedule-1';
  
  try {
    sendScheduledMessage(validSchedule);
    console.log('✓ Sent successfully\n');
  } catch (error) {
    console.error('✗ Error:', error.message, '\n');
  }
  
  // Test 2: Empty recipient
  console.log('--- Test 2: Empty Recipient (should fail) ---');
  const noRecipient = new Schedule(
    'user@test.com',
    'Test message',
    new Date(Date.now() + 3600000),
    'individual',
    ''
  );
  noRecipient.id = 'schedule-2';
  
  try {
    sendScheduledMessage(noRecipient);
    console.log('✗ Should have thrown error\n');
  } catch (error) {
    console.log('✓ Correctly rejected:', error.message, '\n');
  }
  
  // Test 3: Already sent
  console.log('--- Test 3: Already Sent (should fail) ---');
  const alreadySent = new Schedule(
    'user@test.com',
    'Test message',
    new Date(Date.now() + 3600000),
    'individual',
    '923001234567@s.whatsapp.net'
  );
  alreadySent.id = 'schedule-3';
  alreadySent.status = 'sent';
  
  try {
    sendScheduledMessage(alreadySent);
    console.log('✗ Should have thrown error\n');
  } catch (error) {
    console.log('✓ Correctly rejected:', error.message, '\n');
  }
  
  console.log('=== End Schedule Sender Demo ===');
}

module.exports = {
  sendScheduledMessage,
  sendScheduledMessageSafe,
  sendScheduledMessageWithLogging,
  validateScheduleForSending,
  demoScheduleSender
};
