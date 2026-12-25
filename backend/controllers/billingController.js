const billing = require('../services/billingService');

/** Answers with the handler's result. Messages meant for people have a status; anything else stays in the log. */
const answer = (handler, status = 200) => async (req, res) => {
  try {
    const data = await handler(req);
    res.status(status).json({ success: true, data: data ?? null });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    if (error.missing) return res.status(503).json({ success: false, message: 'Billing isn’t switched on yet.' });
    console.error(`❌ Billing ${req.method} ${req.route.path}:`, error.message);
    res.status(500).json({ success: false, message: 'Something went wrong. Try again.' });
  }
};

const requireAdmin = (req, res, next) =>
  billing.isAdmin(req.user.email) ? next() : res.status(403).json({ success: false, message: 'Only Karoobaat admins can open this.' });

module.exports = {
  requireAdmin,
  getBilling: answer((req) => billing.getBilling(req.tenant)),
  quote: answer((req) => billing.quote(req.tenant, req.body.plan, req.body.code)),
  submitPayment: answer((req) => billing.submitPayment(req.tenant, req.body, req.files?.proof), 201),
  cancelPayment: answer((req) => billing.cancelPayment(req.tenant, req.params.payment_id)),

  adminOverview: answer(() => billing.adminOverview()),
  proofLink: answer(async (req) => ({ url: await billing.proofLink(req.params.payment_id) })),
  approvePayment: answer((req) => billing.decidePayment(req.params.payment_id, true, null, req.user.email)),
  rejectPayment: answer((req) => billing.decidePayment(req.params.payment_id, false, req.body.note, req.user.email)),
  createCode: answer((req) => billing.createCode(req.body, req.user.email), 201),
  setCodeActive: answer((req) => billing.setCodeActive(req.params.code_id, req.body.active)),
  savePaymentDetails: answer(async (req) => ({ payment_details: await billing.savePaymentDetails(req.body.payment_details) })),
  listAccounts: answer((req) => billing.listAccounts(req.query.search)),
  setPlan: answer((req) => billing.setPlan(req.params.email, req.body, req.user.email))
};
