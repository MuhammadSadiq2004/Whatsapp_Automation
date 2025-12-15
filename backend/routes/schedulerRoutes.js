const express = require('express');
const router = express.Router();
const schedulerController = require('../controllers/schedulerController');

// Noting mode routes (for capturing group JIDs)
router.post('/scheduler/noting/start', schedulerController.startNotingMode);
router.post('/scheduler/noting/stop', schedulerController.stopNotingMode);
router.get('/scheduler/groups', schedulerController.getCapturedGroups);
router.post('/scheduler/groups/clear', schedulerController.clearCapturedGroups);

// Utility routes
router.post('/scheduler/phone-to-jid', schedulerController.convertPhoneToJid);

// Schedule CRUD routes
router.post('/schedules', schedulerController.createSchedule);
router.get('/schedules', schedulerController.getSchedules);
router.get('/schedules/:id', schedulerController.getScheduleById);
router.put('/schedules/:id', schedulerController.updateSchedule);
router.delete('/schedules/:id', schedulerController.deleteSchedule);

// Attachment upload route
router.post('/scheduler/upload', schedulerController.upload.single('attachment'), schedulerController.uploadAttachment);

// Manual processing route (for testing)
router.post('/scheduler/process', schedulerController.processScheduledMessages);

module.exports = router;
