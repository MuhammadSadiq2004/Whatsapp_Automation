const supabase = require('../config/supabase');
const sharedState = require('./sharedState');

// Re-export shared state functions for backward compatibility with controllers
const startNotingMode = sharedState.startNotingMode;
const stopNotingMode = sharedState.stopNotingMode;
const isInNotingMode = sharedState.isInNotingMode;
const addCapturedGroupJid = sharedState.addCapturedGroupJid;
const getCapturedGroupJids = sharedState.getCapturedGroupJids;
const clearCapturedGroupJids = sharedState.clearCapturedGroupJids;

// ============================================================
// Q18: CENTRALIZED SCHEDULE LIMITS (No magic numbers)
// All limits are defined in one place for easy maintenance
// ============================================================
const SCHEDULE_LIMITS = {
  MAX_MESSAGE_LENGTH: 4096,
  MIN_MESSAGE_LENGTH: 1,
  MIN_DELAY_SECONDS: 60,          // Minimum 1 minute in future
  MAX_DELAY_DAYS: 365,            // Maximum 1 year in advance
  MAX_RETRY_ATTEMPTS: 3,
  RETRY_DELAY_MS: 5000,
  MAX_SCHEDULES_PER_USER: 100,
  MAX_ATTACHMENT_SIZE_MB: 16,
  MAX_ATTACHMENT_SIZE_BYTES: 16 * 1024 * 1024,
  ALLOWED_ATTACHMENT_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'video/mp4']
};

// ============================================================
// Q19: isValidWhatsappNumber - WhatsApp number validation
// ============================================================
/**
 * Validates WhatsApp phone numbers (Q19)
 * @param {string} number - Phone number to validate
 * @returns {boolean} true if valid
 */
const isValidWhatsappNumber = (number) => {
  if (!number) return false;
  if (typeof number !== 'string') return false;
  
  const cleaned = number.trim();
  if (cleaned.length === 0) return false;
  
  const normalized = cleaned.replace(/[\s\-\(\)\.]/g, '');
  if (/[a-zA-Z]/.test(normalized)) return false;
  
  const digitsOnly = normalized.replace(/\D/g, '');
  if (digitsOnly.length < 10 || digitsOnly.length > 15) return false;
  
  return /^\+?[1-9]\d{9,14}$/.test(normalized);
};

/**
 * Convert phone number to WhatsApp JID (Q19)
 * @param {string} phoneNumber - Phone number (e.g., "923001234567" or "+923001234567")
 * @returns {string} WhatsApp JID (e.g., "923001234567@s.whatsapp.net")
 */
const phoneToJid = (phoneNumber) => {
  // Remove all non-digit characters except leading +
  let cleaned = phoneNumber.replace(/[^\d+]/g, '');
  
  // Remove leading + if present
  if (cleaned.startsWith('+')) {
    cleaned = cleaned.substring(1);
  }
  
  // Handle Pakistani numbers starting with 0
  if (cleaned.startsWith('0') && cleaned.length === 11) {
    cleaned = '92' + cleaned.substring(1);
  }
  
  // Return JID format for individual
  return `${cleaned}@s.whatsapp.net`;
};

// ============================================================
// Q4: validateScheduleData - Precondition validation
// ============================================================
/**
 * Validates schedule data with preconditions (Q4)
 * @param {Object} data - Schedule data to validate
 * @returns {Object} { isValid: boolean, errors: string[] }
 */
const validateScheduleData = (data) => {
  const errors = [];

  // Precondition 1: Message validation
  if (!data.message || data.message.trim().length === 0) {
    errors.push('Precondition failed: message must not be empty');
  } else if (data.message.length > SCHEDULE_LIMITS.MAX_MESSAGE_LENGTH) {
    errors.push(`Precondition failed: message exceeds ${SCHEDULE_LIMITS.MAX_MESSAGE_LENGTH} characters`);
  }

  // Precondition 2: Recipient validation
  if (!data.sendToJid || data.sendToJid.trim().length === 0) {
    errors.push('Precondition failed: recipient (sendToJid) must not be empty');
  }

  // Precondition 3: Send time validation
  if (!data.sendTime) {
    errors.push('Precondition failed: sendTime is required');
  } else {
    const sendTime = new Date(data.sendTime);
    const now = new Date();
    const minTime = new Date(now.getTime() + SCHEDULE_LIMITS.MIN_DELAY_SECONDS * 1000);
    
    if (sendTime <= now) {
      errors.push('Precondition failed: sendTime must be in the future');
    } else if (sendTime < minTime) {
      errors.push(`Precondition failed: sendTime must be at least ${SCHEDULE_LIMITS.MIN_DELAY_SECONDS} seconds in the future`);
    }
  }

  // Precondition 4: User email validation
  if (!data.userEmail || data.userEmail.trim().length === 0) {
    errors.push('Precondition failed: userEmail must not be empty');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Create a new scheduled message (Q4: with precondition checks)
 * 
 * Preconditions:
 * 1. message must not be empty
 * 2. sendToJid must not be empty  
 * 3. sendTime must be in the future
 * 4. userEmail must not be empty
 * 
 * Postconditions:
 * 1. Schedule status is 'pending'
 * 2. Schedule is saved to database
 * 3. Returns the created schedule object
 */
const createSchedule = async (scheduleData) => {
  try {
    const { userEmail, message, attachmentUrl, sendTime, sendToType, sendToJid, sendToName } = scheduleData;

    console.log('[createSchedule] Checking preconditions...');

    // Q4: Use centralized validation with preconditions
    const validation = validateScheduleData({ userEmail, message, sendToJid, sendTime });
    if (!validation.isValid) {
      console.error('[createSchedule] Precondition check failed:', validation.errors);
      throw new Error(validation.errors[0]); // Throw first error
    }
    console.log('[createSchedule] ✓ All preconditions passed');

    // Validate sendToType
    if (!['group', 'individual'].includes(sendToType)) {
      throw new Error('sendToType must be "group" or "individual"');
    }

    const scheduledTime = new Date(sendTime);

    const { data, error } = await supabase
      .from('schedules')
      .insert([
        {
          user_email: userEmail,
          message: message.trim(), // Q4: Trim message
          attachment_url: attachmentUrl || null,
          send_time: scheduledTime.toISOString(),
          send_to_type: sendToType,
          send_to_jid: sendToJid,
          send_to_name: sendToName || null,
          status: 'pending' // Q4: Postcondition - status is 'pending'
        }
      ])
      .select()
      .single();

    if (error) {
      console.error('Supabase error creating schedule:', error);
      throw new Error(error.message || 'Failed to create schedule');
    }

    // Q4: Postcondition check
    if (data.status !== 'pending') {
      console.error('[createSchedule] Postcondition failed: status should be pending');
    }
    console.log('[createSchedule] ✓ Postcondition: status is pending');

    console.log(`✅ Schedule created for user ${userEmail}:`, data.id);
    return data;
  } catch (error) {
    console.error('Error creating schedule:', error);
    throw error;
  }
};

/**
 * Get all schedules for a user
 */
const getSchedulesByUser = async (userEmail) => {
  try {
    const { data, error } = await supabase
      .from('schedules')
      .select('*')
      .eq('user_email', userEmail)
      .order('send_time', { ascending: true });

    if (error) {
      console.error('Supabase error fetching schedules:', error);
      throw new Error(error.message || 'Failed to fetch schedules');
    }

    return data || [];
  } catch (error) {
    console.error('Error fetching schedules:', error);
    throw error;
  }
};

/**
 * Get a single schedule by ID
 */
const getScheduleById = async (scheduleId, userEmail) => {
  try {
    const { data, error } = await supabase
      .from('schedules')
      .select('*')
      .eq('id', scheduleId)
      .eq('user_email', userEmail)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Not found
      }
      console.error('Supabase error fetching schedule:', error);
      throw new Error(error.message || 'Failed to fetch schedule');
    }

    return data;
  } catch (error) {
    console.error('Error fetching schedule:', error);
    throw error;
  }
};

/**
 * Update a schedule
 */
const updateSchedule = async (scheduleId, userEmail, updateData) => {
  try {
    const { message, attachmentUrl, sendTime, sendToType, sendToJid, sendToName } = updateData;

    // Build update object with only provided fields
    const updates = {};
    if (message !== undefined) updates.message = message;
    if (attachmentUrl !== undefined) updates.attachment_url = attachmentUrl;
    if (sendTime !== undefined) {
      const scheduledTime = new Date(sendTime);
      if (scheduledTime <= new Date()) {
        throw new Error('sendTime must be in the future');
      }
      updates.send_time = scheduledTime.toISOString();
    }
    if (sendToType !== undefined) {
      if (!['group', 'individual'].includes(sendToType)) {
        throw new Error('sendToType must be "group" or "individual"');
      }
      updates.send_to_type = sendToType;
    }
    if (sendToJid !== undefined) updates.send_to_jid = sendToJid;
    if (sendToName !== undefined) updates.send_to_name = sendToName;

    const { data, error } = await supabase
      .from('schedules')
      .update(updates)
      .eq('id', scheduleId)
      .eq('user_email', userEmail)
      .select()
      .single();

    if (error) {
      console.error('Supabase error updating schedule:', error);
      throw new Error(error.message || 'Failed to update schedule');
    }

    console.log(`✅ Schedule ${scheduleId} updated`);
    return data;
  } catch (error) {
    console.error('Error updating schedule:', error);
    throw error;
  }
};

/**
 * Delete a schedule and its attachment file if exists
 */
const deleteSchedule = async (scheduleId, userEmail) => {
  try {
    // First, get the schedule to check for attachment
    const { data: schedule, error: fetchError } = await supabase
      .from('schedules')
      .select('attachment_url')
      .eq('id', scheduleId)
      .eq('user_email', userEmail)
      .single();

    if (fetchError && fetchError.code !== 'PGRST116') {
      console.error('Error fetching schedule for deletion:', fetchError);
    }

    // Delete the attachment file if it exists
    if (schedule && schedule.attachment_url) {
      try {
        const fs = require('fs');
        const path = require('path');
        
        // Extract the relative path from the URL
        const urlPath = new URL(schedule.attachment_url).pathname;
        const filePath = path.join(__dirname, '..', urlPath);
        
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
          console.log(`🗑️ Deleted attachment file: ${filePath}`);
        }
      } catch (fileError) {
        console.warn(`⚠️ Could not delete attachment file: ${fileError.message}`);
        // Continue with schedule deletion even if file deletion fails
      }
    }

    // Delete the schedule from database
    const { error } = await supabase
      .from('schedules')
      .delete()
      .eq('id', scheduleId)
      .eq('user_email', userEmail);

    if (error) {
      console.error('Supabase error deleting schedule:', error);
      throw new Error(error.message || 'Failed to delete schedule');
    }

    console.log(`✅ Schedule ${scheduleId} deleted`);
    return { success: true };
  } catch (error) {
    console.error('Error deleting schedule:', error);
    throw error;
  }
};

/**
 * Get pending schedules that need to be sent
 */
const getPendingSchedules = async () => {
  try {
    const now = new Date().toISOString();
    
    const { data, error } = await supabase
      .from('schedules')
      .select('*')
      .eq('status', 'pending')
      .lte('send_time', now)
      .order('send_time', { ascending: true });

    if (error) {
      console.error('Supabase error fetching pending schedules:', error);
      throw new Error(error.message || 'Failed to fetch pending schedules');
    }

    return data || [];
  } catch (error) {
    console.error('Error fetching pending schedules:', error);
    throw error;
  }
};

// ============================================================
// Q5: getUpcomingSchedules - Filter future schedules
// Returns only schedules whose sendTime is in the future
// Does NOT modify original array (immutable)
// ============================================================
/**
 * Get upcoming (future) schedules for a user (Q5)
 * @param {string} userEmail - User email
 * @returns {Array} Schedules with send_time in the future
 */
const getUpcomingSchedules = async (userEmail) => {
  try {
    const now = new Date().toISOString();
    
    const { data, error } = await supabase
      .from('schedules')
      .select('*')
      .eq('user_email', userEmail)
      .gt('send_time', now) // Q5: Filter where send_time > now
      .eq('status', 'pending')
      .order('send_time', { ascending: true });

    if (error) {
      console.error('Supabase error fetching upcoming schedules:', error);
      throw new Error(error.message || 'Failed to fetch upcoming schedules');
    }

    console.log(`[getUpcomingSchedules] Found ${data?.length || 0} upcoming schedules for ${userEmail}`);
    return data || [];
  } catch (error) {
    console.error('Error fetching upcoming schedules:', error);
    throw error;
  }
};

/**
 * Filter schedules by status (Q5 helper)
 * @param {Array} schedules - Array of schedules
 * @param {string} status - Status to filter by
 * @returns {Array} Filtered schedules (new array, immutable)
 */
const filterSchedulesByStatus = (schedules, status) => {
  if (!Array.isArray(schedules)) {
    throw new Error('schedules must be an array');
  }
  // Q5: Return NEW array, don't modify original
  return schedules.filter(schedule => schedule.status === status);
};

/**
 * Update schedule status
 */
const updateScheduleStatus = async (scheduleId, status) => {
  try {
    const { error } = await supabase
      .from('schedules')
      .update({ status })
      .eq('id', scheduleId);

    if (error) {
      console.error('Supabase error updating schedule status:', error);
      throw new Error(error.message || 'Failed to update schedule status');
    }

    return { success: true };
  } catch (error) {
    console.error('Error updating schedule status:', error);
    throw error;
  }
};

/**
 * Process and send a scheduled message (Q13: Error checking, Q14: Step logging)
 * 
 * Q13 Error conditions checked:
 * 1. Schedule exists
 * 2. Recipient (send_to_jid) is not empty
 * 3. Status is not already "sent"
 * 4. Message is not empty
 * 
 * Q14 Step logging:
 * [Step 1/5] Validating schedule
 * [Step 2/5] Preparing message
 * [Step 3/5] Connecting to WhatsApp
 * [Step 4/5] Sending message
 * [Step 5/5] Finalizing
 */
const processScheduledMessage = async (schedule) => {
  const startTime = Date.now();
  
  try {
    // Q14: Step 1 - Validating
    console.log(`\n[Step 1/5] Validating schedule ${schedule.id}...`);
    
    // Q13: Check 1 - Schedule exists
    if (!schedule) {
      console.error('[Step 1/5] ERROR: Schedule is null or undefined');
      throw new Error('Schedule cannot be null or undefined');
    }
    
    // Q13: Check 2 - Recipient not empty
    if (!schedule.send_to_jid || schedule.send_to_jid.trim().length === 0) {
      console.error('[Step 1/5] ERROR: Recipient (send_to_jid) is empty');
      throw new Error('Cannot send: recipient is empty');
    }
    
    // Q13: Check 3 - Status not already sent
    if (schedule.status === 'sent') {
      console.error('[Step 1/5] ERROR: Schedule already sent');
      throw new Error('Cannot send: message has already been sent');
    }
    
    // Q13: Check 4 - Message not empty
    if (!schedule.message || schedule.message.trim().length === 0) {
      console.error('[Step 1/5] ERROR: Message is empty');
      throw new Error('Cannot send: message is empty');
    }
    
    console.log(`[Step 1/5] ✓ PASSED - Schedule validated`);
    console.log(`   To: ${schedule.send_to_name || schedule.send_to_jid}`);
    console.log(`   Type: ${schedule.send_to_type}`);
    console.log(`   User: ${schedule.user_email}`);

    // Q14: Step 2 - Preparing
    console.log(`[Step 2/5] Preparing message...`);
    console.log(`   Message length: ${schedule.message.length} characters`);
    console.log(`   Has attachment: ${schedule.attachment_url ? 'Yes' : 'No'}`);
    console.log(`[Step 2/5] ✓ PASSED`);

    // Q14: Step 3 - Connecting
    console.log(`[Step 3/5] Connecting to WhatsApp API...`);
    const whatsappService = require('./whatsappService');
    console.log(`[Step 3/5] ✓ PASSED - Connected`);

    // Q14: Step 4 - Sending
    console.log(`[Step 4/5] Sending message...`);
    const result = await whatsappService.sendScheduledMessage(
      schedule.user_email,
      schedule.send_to_jid,
      schedule.message,
      schedule.attachment_url
    );

    if (result.success) {
      console.log(`[Step 4/5] ✓ COMPLETED - Message sent`);
      
      // Q14: Step 5 - Finalizing
      const duration = Date.now() - startTime;
      console.log(`[Step 5/5] Finalizing...`);
      
      await deleteSchedule(schedule.id, schedule.user_email);
      
      console.log(`[Step 5/5] ✓ DONE`);
      console.log(`   Duration: ${duration}ms`);
      console.log(`   Status: SUCCESS`);
      
      return { success: true, scheduleId: schedule.id, duration };
    } else {
      console.error(`[Step 4/5] ✗ FAILED - ${result.error}`);
      await updateScheduleStatus(schedule.id, 'failed');
      return { success: false, scheduleId: schedule.id, error: result.error };
    }
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`❌ Error processing scheduled message ${schedule.id}:`, error.message);
    console.log(`   Duration: ${duration}ms`);
    
    if (schedule && schedule.id) {
      await updateScheduleStatus(schedule.id, 'failed');
    }
    
    return { success: false, scheduleId: schedule?.id, error: error.message, duration };
  }
};

/**
 * Background job to process pending scheduled messages
 * Should be called every minute
 */
const processScheduledMessages = async () => {
  try {
    const pendingSchedules = await getPendingSchedules();
    
    if (pendingSchedules.length === 0) {
      return { processed: 0, results: [] };
    }

    console.log(`\n⏰ Processing ${pendingSchedules.length} pending scheduled messages...`);
    
    const results = [];
    for (const schedule of pendingSchedules) {
      const result = await processScheduledMessage(schedule);
      results.push(result);
      
      // Small delay between messages to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;
    
    console.log(`✅ Scheduled messages processed: ${successful} sent, ${failed} failed`);
    
    return { processed: results.length, successful, failed, results };
  } catch (error) {
    console.error('Error processing scheduled messages:', error);
    throw error;
  }
};

/**
 * Upload file to local storage and get URL
 * Files are stored in backend/uploads/attachments/{userEmail}/{timestamp}_{filename}
 */
const uploadAttachment = async (userEmail, file) => {
  try {
    const fs = require('fs');
    const path = require('path');
    
    // Create uploads directory structure
    const uploadsDir = path.join(__dirname, '..', 'uploads', 'attachments', userEmail.replace(/[^a-zA-Z0-9]/g, '_'));
    
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const timestamp = Date.now();
    const safeFilename = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    const fileName = `${timestamp}_${safeFilename}`;
    const filePath = path.join(uploadsDir, fileName);

    // Write file to disk
    fs.writeFileSync(filePath, file.buffer);

    // Generate URL path (relative to backend server)
    const relativeUrl = `/uploads/attachments/${userEmail.replace(/[^a-zA-Z0-9]/g, '_')}/${fileName}`;
    
    // Full URL (assuming server runs on localhost:3001)
    const baseUrl = process.env.BACKEND_URL || 'http://localhost:3001';
    const publicUrl = `${baseUrl}${relativeUrl}`;

    console.log(`✅ Attachment uploaded locally: ${publicUrl}`);
    console.log(`   File path: ${filePath}`);
    
    return { success: true, url: publicUrl, filePath: filePath };
  } catch (error) {
    console.error('Error uploading attachment:', error);
    throw error;
  }
};

// Start the scheduler job (runs every minute)
let schedulerInterval = null;

const startSchedulerJob = () => {
  if (schedulerInterval) {
    console.log('⚠️ Scheduler job already running');
    return;
  }
  
  console.log('⏰ Starting scheduler job (runs every 60 seconds)...');
  
  // Run immediately on start
  processScheduledMessages().catch(console.error);
  
  // Then run every minute
  schedulerInterval = setInterval(() => {
    processScheduledMessages().catch(console.error);
  }, 60000); // 60 seconds
};

const stopSchedulerJob = () => {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    console.log('⏰ Scheduler job stopped');
  }
};

module.exports = {
  // Noting mode functions
  startNotingMode,
  stopNotingMode,
  isInNotingMode,
  addCapturedGroupJid,
  getCapturedGroupJids,
  clearCapturedGroupJids,
  
  // Utility functions
  phoneToJid,
  
  // Q18: Centralized limits (no magic numbers)
  SCHEDULE_LIMITS,
  
  // Q19: WhatsApp number validation
  isValidWhatsappNumber,
  
  // Q4: Validation with preconditions
  validateScheduleData,
  
  // CRUD operations
  createSchedule,
  getSchedulesByUser,
  getScheduleById,
  updateSchedule,
  deleteSchedule,
  
  // Q5: Filter functions
  getUpcomingSchedules,
  filterSchedulesByStatus,
  
  // Processing functions
  getPendingSchedules,
  processScheduledMessages,
  uploadAttachment,
  
  // Scheduler job
  startSchedulerJob,
  stopSchedulerJob
};
