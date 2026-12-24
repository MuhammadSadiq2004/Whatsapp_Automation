const catalogImportService = require('./catalogImportService');
const { readWebsite, cleanAddress } = require('./websiteReader');

/**
 * Import products from a shop's website, in two steps: read the site in the
 * background, then save the products the person ticked.
 *
 * Each account has one import at a time, kept in this process's memory (the
 * WhatsApp connections live here too). A restart loses it, and the person
 * simply starts again; nothing is saved before they say so.
 */

const MAX_RUNNING = 3;               // websites read at the same time, all accounts together
const TIME_LIMIT_MS = 5 * 60 * 1000;
const KEEP_MS = 30 * 60 * 1000;      // how long a finished import waits to be saved

const jobs = new Map(); // tenant -> job

const userError = (message, status = 400) => Object.assign(new Error(message), { status });

const forget = (tenant, job) => { if (jobs.get(tenant) === job) jobs.delete(tenant); };

/** What the dashboard sees. */
const toPublic = (job) => {
  if (!job) return { state: 'none' };
  const { state, address, pages, found, error, result } = job;
  if (!result) return { state, address, pages, found, error };
  return {
    state, address, pages, found,
    site: result.site,
    currency: result.currency,
    partial: result.partial,
    failed: result.failed,
    unpriced: result.unpriced,
    repeated: result.repeated,
    products: result.products.map((p, id) => ({
      id, name: p.name, price: p.price, currency: p.currency, image_url: p.image_url, available: p.available, note: p.note,
      description: p.description ? p.description.slice(0, 160) : null
    }))
  };
};

const start = (tenant, address) => {
  const url = cleanAddress(address);
  const current = jobs.get(tenant);
  if (current?.state === 'saving') throw userError('Your products are being saved. Try again in a moment.', 409);
  if ([...jobs.values()].filter((j) => j !== current && j.state === 'reading').length >= MAX_RUNNING) {
    throw userError('Too many websites are being read right now. Try again in a few minutes.', 429);
  }
  current?.stop.abort();

  const job = { state: 'reading', address: url, pages: 0, found: 0, stop: new AbortController() };
  jobs.set(tenant, job);
  const signal = AbortSignal.any([job.stop.signal, AbortSignal.timeout(TIME_LIMIT_MS)]);
  readWebsite(url, { signal, onProgress: (p) => Object.assign(job, p) })
    .then((result) => {
      if (!result.products.length) {
        throw userError(result.unpriced
          ? "We found products on that website, but no prices. The bot needs a price for each one, so add them by hand or import a spreadsheet."
          : "We couldn't find any products on that website. Some sites show them in a way we can't read. You can import a spreadsheet instead.");
      }
      Object.assign(job, { state: 'ready', result, found: result.products.length });
    })
    .catch((error) => {
      if (error.status !== 400) console.error('Website import failed:', error);
      Object.assign(job, { state: 'failed', error: error.status === 400 ? error.message : 'Something went wrong while reading that website. Try again.' });
    })
    .finally(() => setTimeout(() => forget(tenant, job), KEEP_MS).unref());
  return toPublic(job);
};

const status = (tenant) => toPublic(jobs.get(tenant));

const cancel = (tenant) => {
  const job = jobs.get(tenant);
  if (job?.state === 'saving') throw userError('Your products are being saved. Try again in a moment.', 409);
  job?.stop.abort();
  jobs.delete(tenant);
};

/**
 * Save the chosen products.
 * @param {number[]} input.ids     products to save, from status()
 * @param {number}   input.stock   stock for products the website says are available: it rarely gives numbers
 * @param {string}   input.currency
 */
const save = async (tenant, { ids, stock, currency } = {}) => {
  const job = jobs.get(tenant);
  if (!job?.result) throw userError('That import is no longer open. Read the website again.', 409);
  if (job.state === 'saving') throw userError('Your products are already being saved.', 409);
  const { products, site } = job.result;
  const chosen = [...new Set(Array.isArray(ids) ? ids : [])].map((id) => (Number.isInteger(id) ? products[id] : null)).filter(Boolean);
  if (!chosen.length) throw userError('Choose at least one product');
  if (!Number.isInteger(stock) || stock < 0 || stock > 1000000) throw userError('Stock must be a whole number, 0 or more');
  const money = String(currency ?? '').trim();
  if (money.length > 8) throw userError('Currency is too long');

  job.state = 'saving';
  try {
    const summary = await catalogImportService.saveProducts(
      tenant,
      chosen.map(({ name, price, description, image_url, url, category }) => ({
        name, price, description,
        ...(image_url ? { image_url } : {}),
        metadata: { ...(money ? { currency: money } : {}), source: site, ...(url ? { source_url: url } : {}), ...(category ? { category } : {}) }
      })),
      (row, existing, index) => {
        const { available } = chosen[index];
        const known = existing?.stock_quantity || 0;
        // Keep a number someone already typed; the website only says available or not
        return { ...row, stock_quantity: available === false ? 0 : available ? known || stock : known };
      }
    );
    forget(tenant, job);
    return summary;
  } catch (error) {
    job.state = 'ready';
    throw error;
  }
};

module.exports = { start, status, cancel, save };
