const supabase = require('../config/supabase');
const sharedState = require('./sharedState');

// Re-export shared state functions for backward compatibility with controllers
const startNotingMode = sharedState.startNotingMode;
const stopNotingMode = sharedState.stopNotingMode;
const isInNotingMode = sharedState.isInNotingMode;
const addCapturedGroupJid = sharedState.addCapturedGroupJid;
const getCapturedGroupJids = sharedState.getCapturedGroupJids;
const clearCapturedGroupJids = sharedState.clearCapturedGroupJids;

/**
 * Convert phone number to WhatsApp JID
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
  
  // Return JID format for individual
  return `${cleaned}@s.whatsapp.net`;
};

/**
 * Create a new scheduled message
 */
const createSchedule = async (scheduleData) => {
  try {
    const { userEmail, message, attachmentUrl, sendTime, sendToType, sendToJid, sendToName } = scheduleData;

    // Validate required fields
    if (!userEmail || !message || !sendTime || !sendToType || !sendToJid) {
      throw new Error('Missing required fields: userEmail, message, sendTime, sendToType, sendToJid');
    }

    // Validate sendToType
    if (!['group', 'individual'].includes(sendToType)) {
      throw new Error('sendToType must be "group" or "individual"');
    }

    // Validate sendTime is in the future
    const scheduledTime = new Date(sendTime);
    if (scheduledTime <= new Date()) {
      throw new Error('sendTime must be in the future');
    }

    const { data, error } = await supabase
      .from('schedules')
      .insert([
        {
          user_email: userEmail,
          message: message,
          attachment_url: attachmentUrl || null,
          send_time: scheduledTime.toISOString(),
          send_to_type: sendToType,
          send_to_jid: sendToJid,
          send_to_name: sendToName || null,
          status: 'pending'
        }
      ])
      .select()
      .single();

    if (error) {
      console.error('Supabase error creating schedule:', error);
      throw new Error(error.message || 'Failed to create schedule');
    }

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
 * Process and send a scheduled message
 */
const processScheduledMessage = async (schedule) => {
  try {
    console.log(`\n📤 Processing scheduled message ${schedule.id}`);
    console.log(`   To: ${schedule.send_to_name || schedule.send_to_jid}`);
    console.log(`   Type: ${schedule.send_to_type}`);
    console.log(`   User: ${schedule.user_email}`);

    // Lazy load whatsappService to avoid circular dependency
    const whatsappService = require('./whatsappService');

    // In this system, user_email IS the userUuid (email is used as the socket key)
    // Send the message via WhatsApp (using sendScheduledMessage which supports attachments)
    const result = await whatsappService.sendScheduledMessage(
      schedule.user_email,  // user_email IS the userUuid/socket key
      schedule.send_to_jid,
      schedule.message,
      schedule.attachment_url
    );

    if (result.success) {
      console.log(`✅ Scheduled message ${schedule.id} sent successfully`);
      
      // Delete the schedule after successful send
      await deleteSchedule(schedule.id, schedule.user_email);
      console.log(`🗑️ Scheduled message ${schedule.id} deleted after successful send`);
      
      return { success: true, scheduleId: schedule.id };
    } else {
      console.error(`❌ Failed to send scheduled message ${schedule.id}:`, result.error);
      
      // Update status to failed
      await updateScheduleStatus(schedule.id, 'failed');
      
      return { success: false, scheduleId: schedule.id, error: result.error };
    }
  } catch (error) {
    console.error(`❌ Error processing scheduled message ${schedule.id}:`, error);
    
    // Update status to failed
    await updateScheduleStatus(schedule.id, 'failed');
    
    return { success: false, scheduleId: schedule.id, error: error.message };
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
  
  // CRUD operations
  createSchedule,
  getSchedulesByUser,
  getScheduleById,
  updateSchedule,
  deleteSchedule,
  
  // Processing functions
  getPendingSchedules,
  processScheduledMessages,
  uploadAttachment,
  
  // Scheduler job
  startSchedulerJob,
  stopSchedulerJob
};
