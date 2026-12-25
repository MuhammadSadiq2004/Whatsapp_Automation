const { asLine } = require('./promptSafety');
const { groupVersions } = require('./categoryService');

/**
 * Which of a brand's products the AI gets to see for one customer message.
 *
 * Sizes and colours of one product are one item. A small shop's items all fit
 * in the prompt. A bigger shop is searched: by the words of the message and the
 * recent chat, by category and by budget. The AI also says in the shop's own words
 * what the customer is looking for ("joote" -> "shoes"); if that finds better
 * products, it answers again with those.
 */

const SHOW_ALL = 80;      // items a shop can have before it is searched
const MAX_ITEMS = 60;     // items in the prompt after a search
const MIN_ITEMS = 30;     // filled up with others to this many, so the AI knows what kind of shop it is
const DETAILED = 8;       // items, those the chat is most about, that come with their whole description
const MAX_VERSIONS = 100; // sizes and colours of one item in the prompt

const WEIGHT = { name: 5, category: 4, version: 3, description: 1 };

const COMMON_WORDS = new Set(`the and for you your are can have has with this that want need show please hello thanks what which how much many does any some
buy order price sent yes not get all one two from there is it in on of to me my do we or an at be if so no ok hi hey give send see look looking like also more
under below above over less than within budget cheap cheapest rs pkr rupees
hai hain ho kya ki ka ke ko se mein main mujhe mujhy chahiye chahye chaiye aap ap ji wala wali wale koi aur bhi dikhao dikhaen dikhayen dikha dein dain do bhejo
kitne kitna kitni ka hy he tak kam zyada sasta sasti saste acha achi
ہے ہیں کیا کی کا کے کو سے میں مجھے چاہیے آپ جی والا والی والے کوئی اور بھی دکھائیں دکھاؤ کتنے کتنا کتنی تک کم`.split(/\s+/));

const normal = (text) => String(text || '').toLowerCase().normalize('NFKC');
/** "tees" -> "tee", "dresses" -> "dress" */
const singular = (word) => (/(ss|sh|ch|x)es$/.test(word) ? word.slice(0, -2) : word.replace(/(?<=\p{L}{2})(?<!s)s$/u, ''));
const wordsOf = (text) => (normal(text).match(/[\p{L}\p{M}\p{N}]+/gu) || []).map(singular);
const searchWords = (text) => [...new Set(wordsOf(text).filter((w) => w.length > 1 && !COMMON_WORDS.has(w)))];

const pairs = (word) => Array.from({ length: word.length - 1 }, (_, i) => word.slice(i, i + 2));
/** 0 to 1: how much two words look alike, for typing mistakes and the many spellings of Roman Urdu */
const likeness = (a, b) => {
  const left = pairs(b);
  const common = pairs(a).filter((p) => { const i = left.indexOf(p); if (i < 0) return false; left.splice(i, 1); return true; }).length;
  return (2 * common) / (a.length + b.length - 2);
};

/** How well a word fits another: whole words count fully, so "red" doesn't find "embroidered" */
const fit = (wanted, word) => {
  if (wanted === word) return 1;
  const [short, long] = wanted.length < word.length ? [wanted, word] : [word, wanted];
  if (short.length >= 4 && long.includes(short)) return long.startsWith(short) ? 0.8 : 0.6;
  if (short.length >= 4 && long.length - short.length <= 2 && likeness(wanted, word) >= 0.6) return 0.5;
  return 0;
};

const NUMBER = String.raw`(?:rs\.?|pkr|₨)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|hazar|hazaar|thousand|ہزار)?(?![\p{L}\d])`;
const BUDGET = [
  ['max', new RegExp(String.raw`(?:under|below|less than|cheaper than|within|up ?to|max(?:imum)?|budget)\D{0,12}?${NUMBER}`, 'iu')],
  ['max', new RegExp(String.raw`${NUMBER}\s*(?:rs\.?|rupees|rupay|روپے)?\s*(?:se kam|say kam|se neeche|tak\b|ke andar|or less|and below|سے کم|تک|کے اندر)`, 'iu')],
  ['min', new RegExp(String.raw`(?:over|above|more than|at least|min(?:imum)?)\s*${NUMBER}`, 'iu')],
  ['min', new RegExp(String.raw`${NUMBER}\s*(?:rs\.?|rupees|rupay|روپے)?\s*(?:se zyada|se ziyada|se upar|سے زیادہ|سے اوپر)`, 'iu')]
];

/** "under 2,000" or "2 hazar tak" -> { max: 2000 } */
const readBudget = (text) => {
  const budget = {};
  for (const [side, pattern] of BUDGET) {
    const [, digits, thousands] = pattern.exec(normal(text)) || [];
    if (digits && budget[side] === undefined) budget[side] = Number(digits.replace(/,/g, '')) * (thousands ? 1000 : 1);
  }
  return budget;
};
const CHEAPEST = /\b(cheap(er|est)?|lowest price|sast[aie])\b|سست/i;

/**
 * The brand's products as items: [{ name, category, products }]. A web page that
 * lists different things, not versions of one, gives an item for each.
 */
const toItems = (products) =>
  groupVersions(products).flatMap(({ name, products: list }) => {
    const oneThing = list.length > 1 && list.every((p) => p.name.split(' - ')[0].trim() === list[0].name.split(' - ')[0].trim());
    return (oneThing ? [{ name, products: list }] : list.map((p) => ({ name: p.name, products: [p] })))
      .map((item) => ({ ...item, category: item.products.map((p) => p.metadata?.category).find(Boolean) || '' }));
  });

/** "Classic Tee - S / Red" -> "S / Red" */
const versionLabel = (product) => asLine(product.name.split(' - ').slice(1).join(' - ')) || asLine(product.name);

const SIZES = ['xxs', 'xs', 's', 'small', 'm', 'medium', 'l', 'large', 'xl', 'xxl', '2xl', 'xxxl', '3xl', '4xl', '5xl'];
/** Small to large; anything that isn't a size stays where it was */
const inSizeOrder = (labels) => {
  const place = (x) => (/^\d+(\.\d+)?$/.test(x) ? Number(x) : SIZES.indexOf(x.toLowerCase()));
  return labels.every((x) => place(x) >= 0) ? [...labels].sort((a, b) => place(a) - place(b)) : labels;
};

/** "S / Red", "S / Blue", "M / Red", "M / Blue" -> "S, M / Red, Blue", but only if every combination is there */
const listVersions = (labels, max) => {
  const parts = labels.map((l) => l.split(' / '));
  const choices = (parts[0] || []).map((_, i) => inSizeOrder([...new Set(parts.map((p) => p[i]))]));
  const complete = parts.every((p) => p.length === choices.length) && choices.reduce((n, c) => n * c.length, 1) === new Set(labels).size;
  if (complete) return choices.map((c) => (c.length > max ? `${c.slice(0, max).join(', ')}…` : c.join(', '))).join(' / ');
  return labels.length > max ? `${labels.slice(0, max).join(', ')}…` : labels.join(', ');
};

const prices = (item) => item.products.map((p) => Number(p.price) || 0);

const itemWords = new WeakMap(); // one message can search the same items up to three times
const wordsOfItem = (item) => {
  if (!itemWords.has(item)) {
    itemWords.set(item, {
      name: searchWords(item.name),
      category: searchWords(item.category),
      version: item.products.length > 1 ? [...new Set(item.products.flatMap((p) => wordsOf(versionLabel(p))))] : [],
      description: searchWords(String(item.products[0].description || '').slice(0, 1000))
    });
  }
  return itemWords.get(item);
};

/** The items that fit, best first: [{ item, score }]. `texts` are [text, weight]: what counts most has the highest weight. */
const rank = (items, texts, budgetText = '') => {
  const wanted = new Map();
  for (const [text, weight] of texts) for (const w of searchWords(text)) wanted.set(w, Math.max(weight, wanted.get(w) || 0));
  const fields = items.map(wordsOfItem);

  // Products share most of their words, so each different word is compared only once
  const words = new Set(fields.flatMap((f) => Object.values(f).flat()));
  const scores = new Array(items.length).fill(0);
  for (const [word, weight] of [...wanted].sort((a, b) => b[1] - a[1]).slice(0, 40)) {
    const fitting = new Map();
    for (const x of words) { const value = fit(word, x); if (value) fitting.set(x, value); }
    if (!fitting.size) continue;
    const fits = fields.map((f) => {
      let best = 0;
      for (const field in WEIGHT) for (const x of f[field]) best = Math.max(best, WEIGHT[field] * (fitting.get(x) || 0));
      return best;
    });
    // A word half the shop's products have says little; a rare one says a lot
    const rare = Math.log(1 + items.length / (1 + fits.filter(Boolean).length));
    fits.forEach((value, i) => { scores[i] += value * weight * rare; });
  }

  const { min = 0, max = Infinity } = readBudget(budgetText);
  const hasBudget = min > 0 || max < Infinity;
  const inBudget = (item) => prices(item).some((p) => p >= min && p <= max);
  const cheapest = CHEAPEST.test(budgetText);
  const anyWord = scores.some(Boolean);
  let ranked = items.map((item, i) => ({ item, score: scores[i] })).filter(({ item, score }) => score > 0 || (!anyWord && (cheapest || (hasBudget && inBudget(item)))));
  // Too expensive ones stay on the list, further down: "nothing under 1,000, but this one is 1,200"
  if (hasBudget) ranked = ranked.map((r) => (inBudget(r.item) ? r : { ...r, score: r.score / 10 }));
  return ranked.sort((a, b) => (cheapest && !anyWord ? 0 : b.score - a.score) || Math.min(...prices(a.item)) - Math.min(...prices(b.item)) || a.item.name.localeCompare(b.item.name));
};

/** Every n-th, so they come from all over the shop */
const spread = (list, count) => (list.length <= count ? list : Array.from({ length: count }, (_, i) => list[Math.floor((i * list.length) / count)]));

/**
 * The items for the prompt, with a ref for each (P1) and, if it comes in
 * several versions, for each of those (P1.2).
 *
 * @param {object[]} items      from toItems
 * @param {string} body         the customer's message
 * @param {object[]} chat       earlier messages, oldest first
 * @param {string} [search]     the AI's words for what the customer is looking for
 * @param {object[]} [found]    products that must be on it, like those in the customer's picture
 * @param {string[]} [keep]    ids of products that must be on it too, like those in an open order
 * @returns {{ items, catalog, partial }} catalog: everything that can be ordered, each with its ref
 */
const selectItems = ({ items, body, chat = [], search = '', found = [], keep = [] }) => {
  const partial = items.length > SHOW_ALL;
  let chosen = items;
  const matches = rank(items, [
    [search, 4],
    [body, search ? 2 : 4],
    ...chat.map((m, i) => [m.text, (i + 1) / chat.length])
  ], `${body} ${search}`).slice(0, MAX_ITEMS).map((r) => r.item);
  if (partial) {
    const others = items.filter((item) => !matches.includes(item));
    chosen = [...matches, ...spread(others, Math.max(0, MIN_ITEMS - matches.length))];
  }
  const foundIds = new Set(found.map((p) => p.id));
  const isFound = (item) => item.products.some((p) => foundIds.has(p.id));
  if (found.length) chosen = [...items.filter(isFound), ...chosen.filter((item) => !isFound(item))];

  chosen = [...chosen, ...items.filter((item) => !chosen.includes(item) && item.products.some((p) => keep.includes(p.id)))];

  const withRefs = chosen.map((item, i) => {
    const ref = `P${i + 1}`;
    return { ...item, ref, detailed: matches.slice(0, DETAILED).includes(item) || isFound(item), products: item.products.map((p, k) => ({ ...p, ref: item.products.length > 1 ? `${ref}.${k + 1}` : ref })) };
  });
  return { partial, items: withRefs, catalog: withRefs.flatMap((item) => item.products) };
};

const CHECK = 5;
/**
 * Whether searching for the AI's own words finds something that wasn't on the
 * list it saw. Only close matches count, or any vague word would cost a second AI call.
 */
const hasBetter = ({ items, selected, body, search }) => {
  if (!selected.partial) return false;
  const seen = new Set(selected.catalog.map((p) => p.id));
  const matches = rank(items, [[search, 1]], body);
  return matches.slice(0, CHECK).some(({ item, score }) => score >= matches[0].score * 0.5 && !item.products.some((p) => seen.has(p.id)));
};

module.exports = { toItems, selectItems, hasBetter, listVersions, rank, readBudget, versionLabel, SHOW_ALL, MAX_VERSIONS };
