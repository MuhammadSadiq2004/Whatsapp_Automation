const express = require('express');
const router = express.Router();
const billing = require('../controllers/billingController');
const { requireAuth, requireOwnTenant } = require('../middleware/auth');
const { limit } = require('../middleware/security');
const { parseUpload } = require('../middleware/upload');

// Per-route auth (this router shares /api with the public webhook routes)
const admin = [requireAuth, billing.requireAdmin];
const ownAccount = [requireAuth, requireOwnTenant('user_uuid')];
const TEN_MINUTES = 10 * 60 * 1000;

router.get('/billing/:user_uuid', ownAccount, billing.getBilling);
// Limited, so nobody can guess promo codes
router.post('/billing/:user_uuid/quote', ownAccount, limit({ max: 20, windowMs: TEN_MINUTES }), billing.quote);
router.post('/billing/:user_uuid/payments', ownAccount, limit({ max: 10, windowMs: TEN_MINUTES }), parseUpload(5), billing.submitPayment);
router.delete('/billing/:user_uuid/payments/:payment_id', ownAccount, billing.cancelPayment);

router.get('/admin/billing', admin, billing.adminOverview);
router.get('/admin/billing/payments/:payment_id/proof', admin, billing.proofLink);
router.post('/admin/billing/payments/:payment_id/approve', admin, billing.approvePayment);
router.post('/admin/billing/payments/:payment_id/reject', admin, billing.rejectPayment);
router.post('/admin/billing/codes', admin, billing.createCode);
router.patch('/admin/billing/codes/:code_id', admin, billing.setCodeActive);
router.put('/admin/billing/payment-details', admin, billing.savePaymentDetails);
router.get('/admin/billing/accounts', admin, billing.listAccounts);
router.put('/admin/billing/accounts/:email', admin, billing.setPlan);

module.exports = router;
