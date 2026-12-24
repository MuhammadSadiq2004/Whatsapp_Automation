const contactService = require('../services/contactService');
const templateService = require('../services/templateService');
const campaignService = require('../services/campaignService');

/**
 * Contacts, templates and campaigns. All routes run behind requireAuth and
 * requireOwnTenant, so req.tenant is the brand.
 */

const send = (res, fn) =>
  fn().catch((error) => {
    const status = error.status || (error.badRequest ? 400 : 500);
    if (status >= 500 && status !== 502) console.error('Campaign API error:', error);
    res.status(status).json({ success: false, message: status === 500 ? 'Something went wrong' : error.message, ...(status === 500 ? { error: error.message } : {}) });
  });

// ---------------- contacts ----------------

const listContacts = (req, res) =>
  send(res, async () => {
    const result = await contactService.listContacts(req.tenant, {
      search: String(req.query.search || ''),
      filter: ['all', 'subscribed', 'unsubscribed', 'no_consent'].includes(req.query.filter) ? req.query.filter : 'all',
      limit: req.query.limit
    });
    res.json({ success: true, ...result });
  });

/** POST multipart: file (csv/json), consent ("true"), tags ("vip, lahore") */
const importContacts = (req, res) =>
  send(res, async () => {
    const file = req.files?.file;
    if (!file) return res.status(400).json({ success: false, message: 'Choose a CSV or JSON file' });
    const fileType = String(file.name || '').split('.').pop().toLowerCase();
    if (!['csv', 'json'].includes(fileType)) return res.status(400).json({ success: false, message: 'Only CSV or JSON files can be imported' });
    const summary = await contactService.importContacts(req.tenant, fileType, file.data, {
      consent: String(req.body?.consent) === 'true',
      extraTags: req.body?.tags || ''
    });
    res.json({ success: true, data: summary });
  });

/** POST { subscribed: boolean } for /contacts/:user_uuid/:phone/subscription */
const setSubscription = (req, res) =>
  send(res, async () => {
    if (typeof req.body?.subscribed !== 'boolean') return res.status(400).json({ success: false, message: 'subscribed must be true or false' });
    const contact = await contactService.getContact(req.tenant, String(req.params.phone));
    if (!contact) return res.status(404).json({ success: false, message: 'Contact not found' });
    if (req.body.subscribed && contact.opted_out_at) {
      // Only the customer can undo their own STOP
      return res.status(409).json({ success: false, message: 'This customer unsubscribed. They can subscribe again by replying START.' });
    }
    const updated = req.body.subscribed
      ? await contactService.setOptOut(req.tenant, contact.phone, false)
      : await contactService.setOptOut(req.tenant, contact.phone, true, `Unsubscribed by ${req.user.email}`);
    res.json({ success: true, data: updated });
  });

// ---------------- templates ----------------

const listTemplates = (req, res) =>
  send(res, async () => res.json({ success: true, data: await templateService.listTemplates(req.tenant) }));

const syncTemplates = (req, res) =>
  send(res, async () => res.json({ success: true, data: await templateService.syncTemplates(req.tenant) }));

// ---------------- campaigns ----------------

const listCampaigns = (req, res) =>
  send(res, async () => res.json({ success: true, data: await campaignService.listCampaigns(req.tenant), send_rate: campaignService.SEND_RATE }));

const previewAudience = (req, res) =>
  send(res, async () => res.json({ success: true, data: await campaignService.previewAudience(req.tenant, req.body?.audience) }));

const createCampaign = (req, res) =>
  send(res, async () => res.status(201).json({ success: true, data: await campaignService.createCampaign(req.tenant, req.body, req.user.email) }));

const getCampaign = (req, res) =>
  send(res, async () => {
    const campaign = await campaignService.campaignDetail(req.tenant, req.params.campaign_id);
    if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found' });
    res.json({ success: true, data: campaign });
  });

const changeStatus = (req, res) =>
  send(res, async () => {
    const campaign = await campaignService.changeStatus(req.tenant, req.params.campaign_id, req.params.action);
    if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found' });
    res.json({ success: true, data: campaign });
  });

module.exports = {
  listContacts,
  importContacts,
  setSubscription,
  listTemplates,
  syncTemplates,
  listCampaigns,
  previewAudience,
  createCampaign,
  getCampaign,
  changeStatus
};
