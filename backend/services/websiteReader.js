const http = require('http');
const https = require('https');
const zlib = require('zlib');
const { validateUrl, safeLookup } = require('./webhookService');
const { cleanCategory } = require('./categoryService');
const { speaksToAi } = require('./promptSafety');

/**
 * Reads every product from a shop's website.
 *
 *   1. Shopify shops publish their catalog at /products.json
 *   2. WooCommerce shops publish theirs at /wp-json/wc/store/v1/products
 *   3. Any other site: open the pages in its sitemap (or follow its links) and
 *      read the product data they publish for search engines (JSON-LD, or price
 *      tags in the page's <meta>)
 *
 * Prices are only ever copied, never guessed. A product whose price isn't
 * certain gets a `note`, and the person importing decides.
 *
 * The pages come from strangers, so they are parsed with simple scans whose
 * time grows with the page size, and never with patterns that can hang.
 */

const USER_AGENT = 'KaroobaatImporter/1.0';
const ROBOTS_NAME = 'karoobaatimporter';
const TIMEOUT_MS = 20000;
const MAX_BYTES = 10 * 1024 * 1024; // one page or data file, unpacked
const MAX_REDIRECTS = 5;
const MAX_PRODUCTS = 2000;
const MAX_PAGES = 1000;       // pages opened from a sitemap
const MAX_LINK_PAGES = 300;   // pages opened by following links, when there is no sitemap
const MAX_SITEMAPS = 50;
const PARALLEL = 4;
const MAX_PRICE = 99999999;   // what the products table can hold

const userError = (message) => Object.assign(new Error(message), { status: 400 });

// ---------------------------------------------------------------------------
// Fetching
// ---------------------------------------------------------------------------

/** Check a link and switch http:// to https://. Throws for private addresses. */
const safeUrl = (raw) => {
  try {
    return validateUrl(raw);
  } catch (error) {
    if (/^http:\/\//i.test(raw)) return validateUrl(raw.replace(/^http:/i, 'https:'));
    throw error;
  }
};

/** The address someone typed, with or without https:// */
const cleanAddress = (raw) => {
  const typed = String(raw || '').trim();
  if (!typed) throw userError("Enter your website's address");
  const full = /^[a-z][a-z0-9+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`;
  let host;
  try { host = new URL(full).hostname; } catch { host = ''; }
  if (!/[.:]/.test(host) && host !== 'localhost') throw userError('Enter a website address, like www.yourshop.com');
  return safeUrl(full);
};

const siteOf = (url) => new URL(url).host.toLowerCase().replace(/^www\./, '');
const sleep = (ms, signal) => new Promise((resolve) => {
  const done = () => { clearTimeout(timer); signal?.removeEventListener('abort', done); resolve(); };
  const timer = setTimeout(done, ms);
  signal?.addEventListener('abort', done);
});

const requestOnce = (url, signal) =>
  new Promise((resolve, reject) => {
    const client = url.startsWith('https:') ? https : http;
    const signals = [AbortSignal.timeout(TIMEOUT_MS), signal].filter(Boolean);
    const req = client.get(
      url,
      { lookup: safeLookup, signal: AbortSignal.any(signals), headers: { 'User-Agent': USER_AGENT, 'Accept-Encoding': 'gzip', Accept: 'text/html,application/json,application/xml;q=0.9,*/*;q=0.5' } },
      (res) => {
        const chunks = [];
        let size = 0;
        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            res.destroy();
            return reject(new Error('Page is too large'));
          }
          chunks.push(chunk);
        });
        res.on('error', reject);
        res.on('end', () => {
          let body = Buffer.concat(chunks);
          // Compressed replies, and sitemap.xml.gz files
          if (body[0] === 0x1f && body[1] === 0x8b) {
            try { body = zlib.gunzipSync(body, { maxOutputLength: MAX_BYTES }); } catch { return reject(new Error('Page could not be unpacked')); }
          }
          resolve({ status: res.statusCode, headers: res.headers, text: body.toString('utf8') });
        });
      }
    );
    req.on('error', reject);
  });

/** GET a page. Every redirect is checked like the first address. Stays on `site` when given. */
const get = async (raw, { signal, site } = {}) => {
  let url = safeUrl(raw);
  let waits = 0;
  for (let hops = 0; hops <= MAX_REDIRECTS;) {
    if (site && siteOf(url) !== site) throw new Error('Left the website');
    const res = await requestOnce(url, signal);
    if ([301, 302, 303, 307, 308].includes(res.status) && res.headers.location) {
      url = safeUrl(new URL(res.headers.location, url).toString());
      hops++;
      continue;
    }
    // Asked to slow down: wait, then try again twice at most
    if ((res.status === 429 || res.status === 503) && waits < 2 && !signal?.aborted) {
      waits++;
      await sleep(Math.min(Math.max(Number(res.headers['retry-after']) || 2 * waits, 1), 15) * 1000, signal);
      continue;
    }
    return { ...res, url };
  }
  throw new Error('Too many redirects');
};

const getJson = async (url, options) => {
  try {
    const res = await get(url, options);
    return res.status === 200 ? JSON.parse(res.text) : null;
  } catch {
    return null;
  }
};

// ---------------------------------------------------------------------------
// robots.txt
// ---------------------------------------------------------------------------

/** Returns { allowed(url), sitemaps }. */
const parseRobots = (text) => {
  const groups = [];
  const sitemaps = [];
  let group = null;
  let readingAgents = false;
  for (const line of String(text || '').slice(0, 200000).split(/\r?\n/)) {
    const clean = line.split('#')[0];
    const colon = clean.indexOf(':');
    if (colon < 0) continue;
    const key = clean.slice(0, colon).trim().toLowerCase();
    const value = clean.slice(colon + 1).trim();
    if (key === 'sitemap') sitemaps.push(value);
    else if (key === 'user-agent') {
      if (!readingAgents) groups.push((group = { agents: [], rules: [] }));
      group.agents.push(value.toLowerCase());
      readingAgents = true;
    } else if ((key === 'allow' || key === 'disallow') && group) {
      readingAgents = false;
      if (value) group.rules.push({ allow: key === 'allow', parts: value.replace(/\$$/, '').split('*'), end: value.endsWith('$'), length: value.length });
    }
  }
  const mine = groups.filter((g) => g.agents.includes(ROBOTS_NAME));
  const rules = (mine.length ? mine : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules);

  const matches = (rule, path) => {
    if (!path.startsWith(rule.parts[0])) return false;
    let at = rule.parts[0].length;
    for (const part of rule.parts.slice(1)) {
      const next = path.indexOf(part, at);
      if (next < 0) return false;
      at = next + part.length;
    }
    if (!rule.end || at === path.length) return true;
    return rule.parts.length > 1 && path.endsWith(rule.parts.at(-1));
  };
  const allowed = (url) => {
    const { pathname, search } = new URL(url);
    // The longest matching rule wins, and "allow" wins a tie
    const best = rules.filter((r) => matches(r, pathname + search)).sort((a, b) => b.length - a.length || b.allow - a.allow)[0];
    return !best || best.allow;
  };
  return { allowed, sitemaps };
};

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', bull: '•', reg: '®', copy: '©', trade: '™', deg: '°', times: '×', eacute: 'é' };
const decode = (text) =>
  String(text).replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (all, code) => {
    if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? all;
    const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '';
  });

/** Cut out <style> and <script> with everything inside them. */
const dropBlocks = (html, name) => {
  let out = '';
  let at = 0;
  for (;;) {
    const start = html.indexOf(`<${name}`, at);
    const end = start < 0 ? -1 : html.indexOf(`</${name}>`, start);
    if (end < 0) return out + html.slice(at);
    out += html.slice(at, start);
    at = end + name.length + 3;
  }
};

/** HTML to one line of plain text. */
const plain = (value, max) => {
  if (value === null || value === undefined || typeof value === 'object') return '';
  const html = dropBlocks(dropBlocks(String(value).slice(0, 20000), 'style'), 'script');
  return decode(decode(html.replace(/<[^<>]*>/g, ' ')))
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f\s]+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
};

/** "1,250.50", "1.250,50", "Rs. 1250" -> a number, or NaN */
const toPrice = (value) => {
  if (typeof value === 'number') return value;
  const found = String(value ?? '').slice(0, 60).match(/\d[\d.,]*/);
  if (!found) return NaN;
  let text = found[0].replace(/[.,]+$/, '');
  const lastDot = text.lastIndexOf('.');
  const lastComma = text.lastIndexOf(',');
  if (lastComma > lastDot && (lastDot >= 0 || /^\d+,\d{1,2}$/.test(text))) text = text.replace(/\./g, '').replace(',', '.');
  else text = text.replace(/,/g, '');
  return Number(text);
};

// ---------------------------------------------------------------------------
// Building products
// ---------------------------------------------------------------------------

/**
 * A product as the importer uses it. `available`: true, false, or null when
 * the website doesn't say. Returns null without a name or price.
 */
const makeProduct = ({ name, price, currency, description, image, available, url, note, category }) => {
  const cleanName = plain(name, 200);
  const amount = Math.round(toPrice(price) * 100) / 100;
  if (!cleanName || !Number.isFinite(amount) || amount < 0 || amount > MAX_PRICE) return null;
  let picture = null;
  try { if (image) picture = safeUrl(new URL(String(image), url).toString()); } catch { /* not a usable link */ }
  return {
    name: cleanName,
    price: amount,
    currency: plain(currency, 8).toUpperCase() || null,
    description: plain(description, 2000) || null,
    image_url: picture,
    available: available ?? null,
    url: url || null,
    category: cleanCategory(plain(category, 200)) || null,
    note: speaksToAi(`${cleanName}. ${plain(description, 2000)}`) ? 'The text on the website seems to give instructions to an AI. Read it before you add this' : note || (amount === 0 ? 'Price is 0' : null)
  };
};

/** "Size: S, M, L. Colour: Navy." */
const optionsText = (options) =>
  options.map(({ name, values }) => {
    const list = [...new Set(values.map((v) => plain(v, 60)).filter(Boolean))];
    return list.length ? `${plain(name, 40)}: ${list.slice(0, 30).join(', ')}.` : '';
  }).filter(Boolean).join(' ');

/**
 * One product when every version costs the same, with the choices listed
 * first in its description. Otherwise one product per version, so an order
 * always gets the right price.
 */
const fromVariants = (base, options, variants) => {
  const priced = variants.filter((v) => Number.isFinite(toPrice(v.price)));
  if (!priced.length) return [];
  if (new Set(priced.map((v) => toPrice(v.price))).size === 1) {
    const known = priced.map((v) => v.available).filter((a) => a !== null && a !== undefined);
    return [makeProduct({
      ...base,
      price: priced[0].price,
      available: known.length ? known.includes(true) : null,
      description: [optionsText(options), plain(base.description, 2000)].filter(Boolean).join(' ')
    })].filter(Boolean);
  }
  return priced.map((v) => makeProduct({
    ...base,
    name: v.name || `${plain(base.name, 140)} - ${plain(v.label, 57) || 'Other'}`,
    price: v.price,
    available: v.available,
    image: v.image || base.image
  })).filter(Boolean);
};

// ---------------------------------------------------------------------------
// 1. Shopify
// ---------------------------------------------------------------------------

const readShopify = async (ctx) => {
  const page = (n) => `${ctx.origin}/products.json?limit=250&page=${n}`;
  if (!ctx.robots.allowed(page(1))) return false;
  const first = await getJson(page(1), ctx);
  if (!Array.isArray(first?.products) || !first.products.length || !first.products.every((p) => Array.isArray(p?.variants))) return false;
  const currency = (await getJson(`${ctx.origin}/meta.json`, ctx))?.currency;

  let list = first.products;
  for (let n = 1; list?.length && !ctx.full(); n++) {
    if (n > 1) {
      list = (await getJson(page(n), ctx))?.products;
      if (!Array.isArray(list)) { ctx.partial = true; break; }
    }
    ctx.pages++;
    for (const p of list) {
      const options = (Array.isArray(p.options) ? p.options : [])
        .filter((o) => o && Array.isArray(o.values) && !(o.values.length === 1 && o.values[0] === 'Default Title'));
      ctx.add(fromVariants(
        { name: p.title, category: p.product_type, description: p.body_html, image: p.images?.[0]?.src, currency, url: `${ctx.origin}/products/${p.handle}` },
        options,
        (Array.isArray(p.variants) ? p.variants : []).map((v) => ({ label: v.title, price: v.price, available: v.available, image: v.featured_image?.src }))
      ));
    }
  }
  return true;
};

// ---------------------------------------------------------------------------
// 2. WooCommerce
// ---------------------------------------------------------------------------

const readWooCommerce = async (ctx) => {
  const page = (n) => `${ctx.origin}/wp-json/wc/store/v1/products?per_page=100&page=${n}`;
  if (!ctx.robots.allowed(page(1))) return false;
  let list = await getJson(page(1), ctx);
  if (!Array.isArray(list) || !list.length || !list.every((p) => p?.prices)) return false;

  for (let n = 1; list.length && !ctx.full(); n++) {
    if (n > 1) {
      list = await getJson(page(n), ctx);
      if (!Array.isArray(list)) { ctx.partial = true; break; }
    }
    ctx.pages++;
    for (const p of list) {
      const prices = p.prices || {};
      const range = prices.price_range;
      // Prices come in the smallest unit: "150000" with 2 decimals is 1500.00
      const amount = Number((range && range.min_amount) || prices.price || NaN) / 10 ** (Number(prices.currency_minor_unit) || 0);
      const options = (Array.isArray(p.attributes) ? p.attributes : [])
        .map((a) => ({ name: a?.name, values: (Array.isArray(a?.terms) ? a.terms : []).map((t) => t?.name) }));
      ctx.add([makeProduct({
        name: p.name,
        category: p.categories?.[0]?.name,
        price: amount,
        currency: prices.currency_code,
        description: [optionsText(options), plain(p.short_description || p.description, 2000)].filter(Boolean).join(' '),
        image: p.images?.[0]?.src,
        available: typeof p.is_in_stock === 'boolean' ? p.is_in_stock : null,
        url: p.permalink,
        note: range && range.min_amount !== range.max_amount ? 'Price depends on the option. This is the lowest' : null
      })]);
    }
    if (list.length < 100) break;
  }
  return true;
};

// ---------------------------------------------------------------------------
// 3. Any other site
// ---------------------------------------------------------------------------

/** Attributes of every <name …> tag, with where the tag ends. */
const tagsOf = (html, name) => {
  const out = [];
  const find = new RegExp(`<${name}(?=[\\s>/])`, 'gi');
  for (let hit = find.exec(html); hit; hit = find.exec(html)) {
    const end = html.indexOf('>', hit.index);
    if (end < 0) break;
    const attrs = {};
    const text = html.slice(hit.index + name.length + 1, Math.min(end, hit.index + 4000));
    for (const m of text.matchAll(/(?<![\w:-])([\w:-]{1,40})\s{0,5}=\s{0,5}(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
      attrs[m[1].toLowerCase()] ??= m[2] ?? m[3] ?? m[4];
    }
    out.push({ attrs, end: end + 1 });
    find.lastIndex = end;
  }
  return out;
};

const jsonLdBlocks = (html) => {
  const out = [];
  for (const { attrs, end } of tagsOf(html, 'script')) {
    if (!/ld\+json/i.test(attrs.type || '')) continue;
    const close = html.indexOf('</script', end);
    if (close < 0) break;
    const text = html.slice(end, close).replace('<!--', '').replace('-->', '').trim();
    try {
      out.push(JSON.parse(text));
    } catch {
      // Line breaks inside a text value are a common mistake
      // eslint-disable-next-line no-control-regex
      try { out.push(JSON.parse(text.replace(/[\u0000-\u001f]+/g, ' '))); } catch { /* unreadable */ }
    }
  }
  return out;
};

const asList = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const isType = (node, type) => asList(node?.['@type']).some((t) => String(t).replace(/^.*[/#]/, '') === type);

const findProducts = (node, out = [], depth = 0) => {
  if (!node || typeof node !== 'object' || depth > 6 || out.length > 500) return out;
  if (Array.isArray(node)) node.forEach((n) => findProducts(n, out, depth + 1));
  else if (isType(node, 'Product') || isType(node, 'ProductGroup')) out.push(node);
  else for (const key of ['@graph', 'mainEntity', 'itemListElement', 'item']) findProducts(node[key], out, depth + 1);
  return out;
};

const readOffers = (offers) => {
  const list = asList(offers).filter((o) => o && typeof o === 'object').flatMap((o) => {
    const inner = asList(o.offers).filter((x) => x && typeof x === 'object');
    return inner.length && (o.price === undefined || isType(o, 'AggregateOffer')) ? inner : [o];
  });
  const read = list.map((o) => {
    const spec = asList(o.priceSpecification)[0] || {};
    const low = o.price ?? spec.price ?? o.lowPrice;
    const high = o.price ?? spec.price ?? o.highPrice ?? low;
    const stock = String(asList(o.availability)[0] || '');
    return {
      price: toPrice(low),
      high: toPrice(high),
      currency: o.priceCurrency || spec.priceCurrency,
      available: /InStock|LimitedAvailability|OnlineOnly|PreOrder|BackOrder/i.test(stock) ? true : /OutOfStock|SoldOut|Discontinued/i.test(stock) ? false : null
    };
  }).filter((o) => Number.isFinite(o.price));
  if (!list.length || !read.length) return null;
  const first = read[0].currency;
  const same = read.filter((o) => o.currency === first);
  const price = Math.min(...same.map((o) => o.price));
  const known = same.map((o) => o.available).filter((a) => a !== null);
  return { price, currency: first, varies: same.some((o) => o.price !== price || o.high !== price), available: known.length ? known.includes(true) : null };
};

const imageOf = (value) => {
  const first = asList(value)[0];
  return first && typeof first === 'object' ? first.url || first.contentUrl : first;
};

const fromJsonLd = (node, pageUrl) => {
  let url = pageUrl;
  try { if (typeof node.url === 'string') url = new URL(node.url, pageUrl).toString(); } catch { /* keep the page's */ }
  const base = { name: node.name, category: asList(node.category).find((c) => typeof c === 'string'), description: node.description, image: imageOf(node.image), url };
  const variants = asList(node.hasVariant).filter((v) => v && typeof v === 'object' && v.offers).map((v) => ({ v, offer: readOffers(v.offers) })).filter((x) => x.offer);
  if (variants.length) {
    const options = [['Size', 'size'], ['Colour', 'color']].map(([name, key]) => ({ name, values: variants.map(({ v }) => v[key]) }));
    return fromVariants(
      { ...base, currency: variants[0].offer.currency, image: base.image || imageOf(variants[0].v.image) },
      options,
      variants.map(({ v, offer }) => ({
        name: v.name && v.name !== node.name ? v.name : null,
        label: [v.size, v.color].filter((x) => typeof x === 'string').join(', ') || v.sku,
        price: offer.price, available: offer.available, image: imageOf(v.image)
      }))
    );
  }
  const offer = readOffers(node.offers);
  if (!offer) return [];
  return [makeProduct({ ...base, ...offer, note: offer.varies ? 'Price depends on the option. This is the lowest' : null })].filter(Boolean);
};

/** Price tags in <meta>, for pages without JSON-LD. Only when the page is about one product. */
const fromMeta = (html, pageUrl) => {
  const metas = tagsOf(html, 'meta').map((t) => t.attrs);
  const meta = (...names) => {
    for (const name of names) {
      const hit = metas.find((a) => [a.property, a.name].some((k) => k && k.toLowerCase() === name) && a.content);
      if (hit) return hit.content;
    }
    return undefined;
  };
  const tagged = metas.filter((a) => a.itemprop === 'price' && a.content);
  const price = meta('product:price:amount', 'og:price:amount') ?? (tagged.length === 1 ? tagged[0].content : undefined);
  let name = meta('og:title');
  if (price === undefined || !name) return [];
  const site = meta('og:site_name');
  if (site && name.length > site.length && name.endsWith(site)) name = name.slice(0, -site.length).replace(/[\s|–—:·-]+$/, '') || name;
  const stock = meta('product:availability', 'og:availability') || '';
  return [makeProduct({
    name, price,
    currency: meta('product:price:currency', 'og:price:currency') ?? metas.find((a) => a.itemprop === 'pricecurrency' || a.itemprop === 'priceCurrency')?.content,
    description: meta('og:description', 'description'),
    image: meta('og:image'),
    available: /in ?stock|instock/i.test(stock) ? true : /out|oos/i.test(stock) ? false : null,
    url: pageUrl
  })].filter(Boolean);
};

const productsOnPage = (html, pageUrl) => {
  const nodes = jsonLdBlocks(html).flatMap((block) => findProducts(block));
  const found = nodes.flatMap((node) => fromJsonLd(node, pageUrl));
  return { products: found.length ? found : fromMeta(html, pageUrl), unpriced: nodes.length > 0 && !found.length };
};

const PRODUCT_PATH = /\/(products?|items?|shop|store|p|dp|catalog)\/[^/?]+/i;
const NOT_A_PAGE = /\.(jpe?g|png|gif|webp|svg|ico|css|js|json|xml|pdf|zip|mp4|webm|woff2?|ttf)$/i;
const DEAD_END = /\/(cart|checkout|basket|account|login|register|wishlist|wp-admin|admin|search)(\/|$)/i;

/** Page addresses from the site's sitemaps, product pages first and alone when they can be told apart. */
const sitemapPages = async (ctx) => {
  const waiting = (ctx.robots.sitemaps.length ? ctx.robots.sitemaps : ['/sitemap.xml', '/sitemap_index.xml'])
    .map((s) => { try { return new URL(s, ctx.origin).toString(); } catch { return null; } }).filter(Boolean);
  const seen = new Set();
  const pages = new Set();
  let productPages = false;
  const readOne = async (url) => {
    try {
      const res = await get(url, ctx);
      return res.status === 200 ? res.text.replace(/<!\[CDATA\[|\]\]>/g, '') : '';
    } catch { return ''; }
  };
  while (waiting.length && seen.size < MAX_SITEMAPS && !ctx.stopped() && pages.size < MAX_PAGES * 20) {
    const batch = [...new Set(waiting.splice(0, PARALLEL))].filter((url) => !seen.has(url));
    batch.forEach((url) => seen.add(url));
    for (const text of await Promise.all(batch.map(readOne))) {
      const links = [...text.matchAll(/<loc>\s{0,50}([^<\s]{1,2000})/gi)].map((m) => decode(m[1]));
      if (/<sitemapindex/i.test(text)) {
        const file = (l) => l.split('?')[0].split('/').pop();
        // Not the "item" inside "sitemap"
        const product = links.filter((l) => /product|(?<!s)item/i.test(file(l)) && !/cat|tag|brand|collection|image/i.test(file(l)));
        if (product.length) { productPages = true; waiting.length = 0; waiting.push(...product); }
        else if (!productPages) waiting.push(...links);
      } else links.forEach((l) => pages.add(l));
    }
  }
  const all = [...pages].filter((l) => { try { return siteOf(l) === ctx.site && !NOT_A_PAGE.test(new URL(l).pathname); } catch { return false; } });
  if (productPages) return all;
  const product = all.filter((l) => PRODUCT_PATH.test(new URL(l).pathname));
  return product.length ? product : all;
};

const linksOn = (html, pageUrl) =>
  tagsOf(html, 'a').flatMap(({ attrs }) => {
    if (!attrs.href || attrs.href.startsWith('#')) return [];
    try {
      const url = new URL(decode(attrs.href), pageUrl);
      if (!/^https?:$/.test(url.protocol) || siteOf(url) !== siteOf(pageUrl)) return [];
      if (NOT_A_PAGE.test(url.pathname) || DEAD_END.test(url.pathname)) return [];
      url.hash = '';
      return [url.toString()];
    } catch { return []; }
  });

/** Open pages a few at a time and collect their products. */
const readPages = async (ctx, start, { follow, limit }) => {
  const queue = [...new Set(start)];
  const queued = new Set(queue);
  let opened = 0;
  let busy = 0;
  const worker = async () => {
    while (!ctx.full()) {
      const url = queue.shift();
      if (!url) {
        if (!busy) return;
        await sleep(50, ctx.signal);
        continue;
      }
      if (ctx.visited.has(url) || !ctx.robots.allowed(url)) continue;
      if (opened >= limit) { ctx.partial = true; return; }
      ctx.visited.add(url);
      opened++;
      busy++;
      try {
        const res = await get(url, ctx);
        if (res.status === 200) {
          const { products, unpriced } = productsOnPage(res.text, res.url);
          ctx.add(products);
          if (unpriced) ctx.unpriced++;
          if (follow) {
            const fresh = linksOn(res.text, res.url).filter((l) => !queued.has(l));
            fresh.forEach((l) => queued.add(l));
            const product = fresh.filter((l) => PRODUCT_PATH.test(new URL(l).pathname));
            queue.unshift(...product);
            if (queue.length < 5000) queue.push(...fresh.filter((l) => !product.includes(l)));
          }
        } else ctx.failed++;
      } catch { if (!ctx.stopped()) ctx.failed++; } finally {
        busy--;
        ctx.pages++;
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
};

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

const explain = (error) => {
  if (error.status === 400) return error;
  if (error.code === 'EPRIVATE') return userError('Private and local addresses are not allowed');
  if (error.code === 'ENOTFOUND' || error.code === 'EAI_AGAIN') return userError("We couldn't find that website. Check the address for typing mistakes.");
  return userError("We couldn't open that website. Check that it opens in your browser, then try again.");
};

/**
 * Read a shop's products.
 * @param {string} address  what the person typed
 * @param {object} [options]
 * @param {AbortSignal} [options.signal]  stops early and returns what was found
 * @param {(p: { pages, found }) => void} [options.onProgress]
 * @returns {Promise<{ site, source, currency, products, partial, failed, unpriced, repeated }>}
 *   partial:  true when a limit was reached before the end
 *   failed:   pages that couldn't be opened
 *   unpriced: products left out because the page gave no price
 *   repeated: products left out because another one has the same name
 */
const readWebsite = async (address, { signal, onProgress = () => {} } = {}) => {
  let home;
  try { home = await get(cleanAddress(address), { signal }); } catch (error) { throw explain(error); }
  if ([401, 403, 429, 503].includes(home.status)) throw userError(`That website refused to let us read it (error ${home.status}). Its bot protection may be blocking us.`);
  if (home.status !== 200) throw userError(`That page answered with error ${home.status}. Check the address.`);

  const origin = new URL(home.url).origin;
  const byName = new Map();
  const ctx = {
    origin, site: siteOf(home.url), signal,
    visited: new Set(), pages: 0, failed: 0, unpriced: 0, repeated: 0, partial: false,
    stopped: () => Boolean(signal?.aborted),
    full() {
      const full = byName.size >= MAX_PRODUCTS || this.stopped();
      if (full) this.partial = true;
      return full;
    },
    add(products) {
      for (const product of products) {
        if (!product || byName.size >= MAX_PRODUCTS) continue;
        const key = product.name.toLowerCase();
        const known = byName.get(key);
        if (!known) byName.set(key, product);
        // The same product seen on another page doesn't count as a repeat
        else if (known.price !== product.price) this.repeated++;
      }
      onProgress({ pages: this.pages, found: byName.size });
    }
  };
  let robotsText = '';
  try {
    const res = await get(`${origin}/robots.txt`, ctx);
    if (res.status === 200) robotsText = res.text;
  } catch { /* none */ }
  ctx.robots = parseRobots(robotsText);

  let source = 'pages';
  if (await readShopify(ctx)) source = 'shopify';
  else if (await readWooCommerce(ctx)) source = 'woocommerce';
  else {
    if (!ctx.robots.allowed(home.url)) throw userError("Your website's robots.txt file tells tools like this one not to read it. Allow \"KaroobaatImporter\" there, or import a spreadsheet instead.");
    const listed = await sitemapPages(ctx);
    if (listed.length) await readPages(ctx, listed, { follow: false, limit: MAX_PAGES });
    if (!byName.size && !ctx.stopped()) {
      ctx.partial = false;
      await readPages(ctx, [home.url], { follow: true, limit: MAX_LINK_PAGES });
    }
  }

  const products = [...byName.values()];
  // Most shops use one currency; anything else needs a look
  const counts = new Map();
  for (const p of products) if (p.currency) counts.set(p.currency, (counts.get(p.currency) || 0) + 1);
  const currency = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  for (const p of products) if (p.currency && p.currency !== currency) p.note ||= `Price is in ${p.currency}`;

  return { site: ctx.site, source, currency, products, partial: ctx.partial, failed: ctx.failed, unpriced: ctx.unpriced, repeated: ctx.repeated };
};

module.exports = { readWebsite, cleanAddress, parseRobots, productsOnPage, toPrice, MAX_PRODUCTS };
