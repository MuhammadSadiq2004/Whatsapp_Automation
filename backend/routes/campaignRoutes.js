const express = require('express');
const router = express.Router();
const fileUpload = require('express-fileupload');
const campaignController = require('../controllers/campaignController');
const { requireAuth, requireOwnTenant } = require('../middleware/auth');

// Per-route auth (this router shares /api with the public webhook routes)
const ownAccount = [requireAuth, requireOwnTenant('user_uuid')];

// The chatbot router (mounted earlier at /api) may already have parsed the upload
const uploadParser = fileUpload({ limits: { fileSize: 10 * 1024 * 1024 } });
const parseUpload = (req, res, next) => (req.files ? next() : uploadParser(req, res, next));

// Contacts
router.get('/contacts/:user_uuid', ownAccount, campaignController.listContacts);
router.post('/contacts/:user_uuid/import', ownAccount, parseUpload, campaignController.importContacts);
router.post('/contacts/:user_uuid/:phone/subscription', ownAccount, campaignController.setSubscription);

// Message templates (from Meta)
router.get('/templates/:user_uuid', ownAccount, campaignController.listTemplates);
router.post('/templates/:user_uuid/sync', ownAccount, campaignController.syncTemplates);

// Campaigns
router.get('/campaigns/:user_uuid', ownAccount, campaignController.listCampaigns);
router.post('/campaigns/:user_uuid', ownAccount, campaignController.createCampaign);
router.post('/campaigns/:user_uuid/preview', ownAccount, campaignController.previewAudience);
router.get('/campaigns/:user_uuid/:campaign_id', ownAccount, campaignController.getCampaign);
router.post('/campaigns/:user_uuid/:campaign_id/:action', ownAccount, campaignController.changeStatus);

module.exports = router;
