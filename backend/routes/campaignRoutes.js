const express = require('express');
const router = express.Router();
const campaignController = require('../controllers/campaignController');
const { requireAuth, requireOwnTenant } = require('../middleware/auth');
const { parseUpload } = require('../middleware/upload');

// Per-route auth (this router shares /api with the public webhook routes)
const ownAccount = [requireAuth, requireOwnTenant('user_uuid')];

// Contacts
router.get('/contacts/:user_uuid', ownAccount, campaignController.listContacts);
router.post('/contacts/:user_uuid/import', ownAccount, parseUpload(10), campaignController.importContacts);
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
