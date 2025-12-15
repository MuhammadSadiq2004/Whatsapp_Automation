const schedulerService = require('../services/schedulerService');
const multer = require('multer');

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

/**
 * Start noting mode for capturing group JIDs
 */
const startNotingMode = async (req, res) => {
  try {
    const { userEmail } = req.body;
    
    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'userEmail is required'
      });
    }

    const result = schedulerService.startNotingMode(userEmail);
    
    res.status(200).json({
      success: true,
      message: result.message
    });
  } catch (error) {
    console.error('Error starting noting mode:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to start noting mode',
      error: error.message
    });
  }
};

/**
 * Stop noting mode
 */
const stopNotingMode = async (req, res) => {
  try {
    const { userEmail } = req.body;
    
    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'userEmail is required'
      });
    }

    const result = schedulerService.stopNotingMode(userEmail);
    
    res.status(200).json({
      success: true,
      message: result.message
    });
  } catch (error) {
    console.error('Error stopping noting mode:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to stop noting mode',
      error: error.message
    });
  }
};

/**
 * Get captured group JIDs
 */
const getCapturedGroups = async (req, res) => {
  try {
    const { userEmail } = req.query;
    
    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'userEmail is required'
      });
    }

    const groups = schedulerService.getCapturedGroupJids(userEmail);
    
    res.status(200).json({
      success: true,
      data: groups
    });
  } catch (error) {
    console.error('Error getting captured groups:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get captured groups',
      error: error.message
    });
  }
};

/**
 * Clear captured group JIDs
 */
const clearCapturedGroups = async (req, res) => {
  try {
    const { userEmail } = req.body;
    
    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'userEmail is required'
      });
    }

    const result = schedulerService.clearCapturedGroupJids(userEmail);
    
    res.status(200).json({
      success: true,
      message: result.message
    });
  } catch (error) {
    console.error('Error clearing captured groups:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to clear captured groups',
      error: error.message
    });
  }
};

/**
 * Convert phone number to JID
 */
const convertPhoneToJid = async (req, res) => {
  try {
    const { phoneNumber } = req.body;
    
    if (!phoneNumber) {
      return res.status(400).json({
        success: false,
        message: 'phoneNumber is required'
      });
    }

    const jid = schedulerService.phoneToJid(phoneNumber);
    
    res.status(200).json({
      success: true,
      data: { jid }
    });
  } catch (error) {
    console.error('Error converting phone to JID:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to convert phone to JID',
      error: error.message
    });
  }
};

/**
 * Create a new schedule
 */
const createSchedule = async (req, res) => {
  try {
    const { userEmail, message, attachmentUrl, sendTime, sendToType, sendToJid, sendToName } = req.body;

    if (!userEmail || !message || !sendTime || !sendToType || !sendToJid) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: userEmail, message, sendTime, sendToType, sendToJid'
      });
    }

    const schedule = await schedulerService.createSchedule({
      userEmail,
      message,
      attachmentUrl,
      sendTime,
      sendToType,
      sendToJid,
      sendToName
    });

    res.status(201).json({
      success: true,
      message: 'Schedule created successfully',
      data: schedule
    });
  } catch (error) {
    console.error('Error creating schedule:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create schedule',
      error: error.message
    });
  }
};

/**
 * Get all schedules for a user
 */
const getSchedules = async (req, res) => {
  try {
    const { userEmail } = req.query;
    
    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'userEmail is required'
      });
    }

    const schedules = await schedulerService.getSchedulesByUser(userEmail);

    res.status(200).json({
      success: true,
      data: schedules
    });
  } catch (error) {
    console.error('Error fetching schedules:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch schedules',
      error: error.message
    });
  }
};

/**
 * Get a single schedule by ID
 */
const getScheduleById = async (req, res) => {
  try {
    const { id } = req.params;
    const { userEmail } = req.query;

    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'userEmail is required'
      });
    }

    const schedule = await schedulerService.getScheduleById(id, userEmail);

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found'
      });
    }

    res.status(200).json({
      success: true,
      data: schedule
    });
  } catch (error) {
    console.error('Error fetching schedule:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch schedule',
      error: error.message
    });
  }
};

/**
 * Update a schedule
 */
const updateSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    const { userEmail, message, attachmentUrl, sendTime, sendToType, sendToJid, sendToName } = req.body;

    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'userEmail is required'
      });
    }

    const schedule = await schedulerService.updateSchedule(id, userEmail, {
      message,
      attachmentUrl,
      sendTime,
      sendToType,
      sendToJid,
      sendToName
    });

    res.status(200).json({
      success: true,
      message: 'Schedule updated successfully',
      data: schedule
    });
  } catch (error) {
    console.error('Error updating schedule:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update schedule',
      error: error.message
    });
  }
};

/**
 * Delete a schedule
 */
const deleteSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    const { userEmail } = req.body;

    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'userEmail is required'
      });
    }

    await schedulerService.deleteSchedule(id, userEmail);

    res.status(200).json({
      success: true,
      message: 'Schedule deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting schedule:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete schedule',
      error: error.message
    });
  }
};

/**
 * Upload attachment
 */
const uploadAttachment = async (req, res) => {
  try {
    const { userEmail } = req.body;
    const file = req.file;

    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: 'userEmail is required'
      });
    }

    if (!file) {
      return res.status(400).json({
        success: false,
        message: 'File is required'
      });
    }

    const result = await schedulerService.uploadAttachment(userEmail, file);

    res.status(200).json({
      success: true,
      message: 'Attachment uploaded successfully',
      data: { url: result.url }
    });
  } catch (error) {
    console.error('Error uploading attachment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload attachment',
      error: error.message
    });
  }
};

/**
 * Manually trigger processing of scheduled messages (for testing)
 */
const processScheduledMessages = async (req, res) => {
  try {
    const result = await schedulerService.processScheduledMessages();

    res.status(200).json({
      success: true,
      message: `Processed ${result.processed} scheduled messages`,
      data: result
    });
  } catch (error) {
    console.error('Error processing scheduled messages:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process scheduled messages',
      error: error.message
    });
  }
};

module.exports = {
  startNotingMode,
  stopNotingMode,
  getCapturedGroups,
  clearCapturedGroups,
  convertPhoneToJid,
  createSchedule,
  getSchedules,
  getScheduleById,
  updateSchedule,
  deleteSchedule,
  uploadAttachment,
  processScheduledMessages,
  upload
};
