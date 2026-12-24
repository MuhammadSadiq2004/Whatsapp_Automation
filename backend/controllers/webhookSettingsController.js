const supabase = require('../config/supabase');
const webhookService = require('../services/webhookService');

/**
 * Settings for a brand's outgoing webhooks. All routes run behind requireAuth
 * and requireOwnTenant, so req.tenant is the brand.
 */

const send = (res, fn) =>
  fn().catch((error) => {
    const status = error.status || 500;
    if (status >= 500) console.error('Webhook settings error:', error);
    res.status(status).json({ success: false, message: status === 500 ? 'Something went wrong' : error.message });
  });

const notFound = (res) => res.status(404).json({ success: false, message: 'Webhook not found' });

const list = (req, res) =>
  send(res, async () => {
    res.json({
      success: true,
      data: await webhookService.listEndpoints(req.tenant),
      events: webhookService.EVENTS,
      retry_delays_ms: webhookService.RETRY_DELAYS_MS
    });
  });

const create = (req, res) =>
  send(res, async () => {
    const endpoint = await webhookService.createEndpoint(req.tenant, req.body || {});
    res.status(201).json({ success: true, data: endpoint });
  });

const update = (req, res) =>
  send(res, async () => {
    const endpoint = await webhookService.updateEndpoint(req.tenant, req.params.endpoint_id, req.body || {});
    if (!endpoint) return notFound(res);
    res.json({ success: true, data: endpoint });
  });

const remove = (req, res) =>
  send(res, async () => {
    if (!(await webhookService.deleteEndpoint(req.tenant, req.params.endpoint_id))) return notFound(res);
    res.json({ success: true });
  });

const rotateSecret = (req, res) =>
  send(res, async () => {
    const endpoint = await webhookService.rotateSecret(req.tenant, req.params.endpoint_id);
    if (!endpoint) return notFound(res);
    res.json({ success: true, data: endpoint });
  });

const test = (req, res) =>
  send(res, async () => {
    const delivery = await webhookService.sendTest(req.tenant, req.params.endpoint_id);
    if (!delivery) return notFound(res);
    res.json({ success: true, data: delivery });
  });

const deliveries = (req, res) =>
  send(res, async () => {
    const rows = await webhookService.listDeliveries(req.tenant, req.params.endpoint_id, req.query.limit);
    if (!rows) return notFound(res);
    res.json({ success: true, data: rows });
  });

/** Send a failed delivery again (with a fresh set of retries). */
const retryDelivery = (req, res) =>
  send(res, async () => {
    const { data, error } = await supabase
      .from('webhook_deliveries')
      .update({ status: 'pending', attempts: 0, next_attempt_at: new Date().toISOString(), error: null })
      .eq('id', req.params.delivery_id)
      .eq('user_uuid', req.tenant)
      .eq('status', 'failed')
      .select();
    if (error && error.code !== '22P02') throw new Error(error.message);
    if (!data?.length) return res.status(404).json({ success: false, message: 'No failed delivery with that id' });
    webhookService.tick().catch(() => {});
    res.json({ success: true, data: data[0] });
  });

module.exports = { list, create, update, remove, rotateSecret, test, deliveries, retryDelivery };
