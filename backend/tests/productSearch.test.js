// Which products the bot looks at and shows, with questions the way customers write them.
const { finish } = require('./isolate');
const path = require('path');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};

(async () => {
  Object.assign(process.env, { SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused', TOKEN_ENCRYPTION_KEY: 'ab'.repeat(32), JWT_SECRET: 'x'.repeat(48), DEFAULT_CURRENCY: 'Rs.' });
  const migrations = path.join(backend, 'migrations');
  const fake = createFakeSupabase(['001_initial_schema.sql', '002_whatsapp_cloud_api.sql', '003_structured_bot.sql', '004_tickets.sql', '005_campaigns.sql', '006_webhooks.sql',
    '008_bot_settings_and_delivery.sql', '009_custom_bot_style.sql', '010_saved_bot_styles.sql', '011_product_settings.sql'].map((f) => path.join(migrations, f)));
  await fake.ready;
  const stub = (rel, exportsObj) => {
    const file = require.resolve(path.join(backend, rel));
    const m = new Module(file); m.filename = file; m.loaded = true; m.exports = exportsObj;
    require.cache[file] = m;
  };
  let answers = [], prompts = [];
  stub('config/supabase.js', fake.client);
  stub('services/geminiService.js', { generateStructured: async ({ prompt }) => {
    prompts.push(prompt);
    const next = answers.length > 1 ? answers.shift() : answers[0];
    return { intent: 'question', language: 'English', looking_for: '', reply: 'ok', sentiment: 'neutral', ...(typeof next === 'function' ? next(prompt) : next) };
  } });
  stub('services/ragService.js', { retrieveContext: async () => ({ context: '', found: false }) });
  const S = require(path.join(backend, 'services/productSearchService.js'));
  const bot = require(path.join(backend, 'services/botService.js'));

  try {
    // ---------- finding ----------
    let id = 0;
    const product = (name, price, category = '', description = '', extra = {}) => ({ id: `id${++id}`, name, price, description, stock_quantity: 5, image_url: null, metadata: { category, source_url: `https://s.pk/${name.split(' - ')[0]}` }, ...extra });
    const shop = S.toItems([
      product('Embroidered Shawl', 900, 'Shawls'), product('Red Mug', 400, 'Mugs'),
      product('Lawn Kameez - S / Blue', 1800, 'Kurtas'), product('Lawn Kameez - M / Red', 1900, 'Kurtas'),
      product('Leather Sandals', 2500, 'Shoes'), product('Kids T-Shirt', 700, 'Shirts'), product('Polo', 1200, 'Shirts')
    ]);
    const find = (q) => S.rank(shop, [[q, 4]], q).map((r) => r.item.name);
    check('sizes and colours are one item', shop.length === 6 && shop.find((i) => i.name === 'Lawn Kameez').products.length === 2, shop.map((i) => i.name));
    check('"red" does not find "embroidered"', find('red').join() === 'Red Mug,Lawn Kameez', find('red'));
    check('another spelling is found', find('qameez dikhao')[0] === 'Lawn Kameez', find('qameez dikhao'));
    check('a typing mistake is found', find('sandels')[0] === 'Leather Sandals', find('sandels'));
    check('a category finds its products', find('shirts').includes('Polo'), find('shirts'));
    check('what fits the budget comes first', find('shirts under 1,000').join() === 'Kids T-Shirt,Polo', find('shirts under 1,000'));
    check('only a budget is enough', find('1k se kam').join() === 'Red Mug,Kids T-Shirt,Embroidered Shawl', find('1k se kam'));
    check('the cheapest comes first', find('sasti cheez')[0] === 'Red Mug', find('sasti cheez'));
    check('budgets in English, Roman Urdu and Urdu', [['under Rs. 2,000', 2000], ['2 hazar tak', 2000], ['2k se kam', 2000], ['۲ 1500 روپے سے کم', 1500]].every(([q, max]) => S.readBudget(q).max === max) && S.readBudget('more than 500').min === 500);
    check('a page with different products is not one item', S.toItems([{ ...product('Cap', 1), metadata: { source_url: 'x' } }, { ...product('Belt', 1), metadata: { source_url: 'x' } }]).length === 2);
    check('sizes and colours are listed shortly, small to large', S.listVersions(['XL / Red', 'S / Red', 'XL / Blue', 'S / Blue'], 15) === 'S, XL / Red, Blue', S.listVersions(['XL / Red', 'S / Red', 'XL / Blue', 'S / Blue'], 15));
    check('a combination that does not exist is never listed', S.listVersions(['S / Red', 'M / Blue'], 15) === 'S / Red, M / Blue');

    const big = S.toItems(Array.from({ length: 5000 }, (_, i) => product(`Cushion ${i}`, 500, 'Home', 'Soft cotton cushion for the sofa in many colours')).concat(product('Leather Sandals', 2500, 'Shoes')));
    const kept = big[4000].products[0].id;
    const started = performance.now();
    const picked = S.selectItems({ items: big, body: 'sandals please', chat: Array.from({ length: 10 }, () => ({ text: 'where is my cushion parcel today brother' })), keep: [kept] });
    const took = performance.now() - started;
    check('5,001 products are searched quickly', took < 1500, `${Math.round(took)} ms`);
    check('the best match is first and the list is short', picked.items[0].name === 'Leather Sandals' && picked.items.length <= 61, picked.items.length);
    check('products of an open order stay on the list', picked.catalog.some((p) => p.id === kept));

    // ---------- showing ----------
    const A = 'shop@example.com';
    const rows = [
      ...['S / Blue', 'M / Blue', 'S / Red', 'M / Red'].map((v) => ({ name: `Lawn Kurta - ${v}`, price: 1800, description: 'Soft lawn', image_url: `https://s.pk/${v.split(' / ')[1]}.jpg`, metadata: { category: 'Kurtas', source_url: 'https://s.pk/kurta' } })),
      { name: 'Poplin Shirt', price: 2225, description: `Size: S, M, L, XL. Color: MAROON. Fit Type - Regular fit Style & Design Regular fit poplin shirt with front button closure. ${'Long sleeves with buttoned cuffs. '.repeat(5)}Material: 100% Cotton`, image_url: 'https://s.pk/poplin.jpg', metadata: { category: 'Shirts', source_url: 'https://s.pk/poplin' } },
      { name: 'Leather Sandals', price: 2500, description: 'Tan', image_url: 'https://s.pk/sandals.jpg', metadata: { category: 'Shoes', source_url: 'https://s.pk/sandals' } },
      ...Array.from({ length: 100 }, (_, i) => ({ name: `Cushion ${i}`, price: 500 + i, description: 'Soft', image_url: null, metadata: { source_url: `https://s.pk/c${i}` } }))
    ];
    const { error } = await fake.client.from('products').insert(rows.map((r) => ({ user_uuid: A, stock_quantity: 5, ...r })));
    if (error) throw new Error(error.message);
    const ask = async (body, ...ai) => { answers = ai; prompts = []; return bot.generateReply({ tenant: A, body, contactPhone: '1', history: [], dryRun: true }); };
    const refIn = (prompt, name) => new RegExp(`^(P\\d+) \\| ${name} \\|`, 'm').exec(prompt)?.[1];

    let o = await ask('show me a kurta', (p) => ({ show_products: [refIn(p, 'Lawn Kurta')] }));
    check('one card for all sizes and colours', o.cards.length === 1 && /\*Lawn Kurta\*/.test(o.cards[0].text) && /: .*S, M|M, S/.test(o.cards[0].text), o.cards);
    check('the AI is called once when the product was found', prompts.length === 1);
    const versions = /^P\d+ \| Lawn Kurta \|.*versions: (.*)$/m.exec(prompts[0])[1].split('; ');
    const refOf = (label) => versions.find((v) => v.includes(label)).split(' ')[0];
    o = await ask('show me a kurta', { show_products: [refOf('S / Blue'), refOf('M / Blue')] });
    check('two sizes with the same photo are shown once', o.cards.length === 1, o.cards);
    o = await ask('show me a kurta', { show_products: [refOf('S / Blue'), refOf('S / Red')] });
    check('two colours are two photos', o.cards.length === 2 && o.cards[0].image_url !== o.cards[1].image_url, o.cards);
    o = await ask('show me the poplin shirt', (p) => ({ show_products: [refIn(p, 'Poplin Shirt')] }));
    check('a card has name, price, sizes and colour, not the whole description', /^\*Poplin Shirt\*\n.*2,225.*\nSize: S, M, L, XL\nColor: MAROON$/.test(o.cards[0]?.text), o.cards);
    check('the AI can read the whole description to answer questions', /100% Cotton/.test(prompts[0]));
    o = await ask('show me the leather sandals', (p) => ({ show_products: [refIn(p, 'Leather Sandals')] }));
    check('a short description stays on the card', /\nTan$/.test(o.cards[0]?.text), o.cards);
    o = await ask('delivery?', { reply: 'Two days.' });
    check('nothing is shown when the AI chose nothing', o.cards.length === 0 && o.text === 'Two days.');

    o = await ask('show me a kurta', (p) => ({ intent: 'order', order_items: [{ product_ref: refIn(p, 'Lawn Kurta'), quantity: 1 }] }));
    check('an order without a size asks which one', /Which \*Lawn Kurta\*/.test(o.text) && !o.draft, o.text);
    o = await ask('lawn kurta m red please', { intent: 'order', order_items: [{ product_ref: refOf('M / Red'), quantity: 2 }] });
    check('an order with a size gets that size', o.draft?.items[0]?.name === 'Lawn Kurta - M / Red' && o.draft.total === 3600, o.draft);

    // "joote" is in no product: the AI says what it means, and answers again with what that finds
    o = await ask('joote dikhao', { looking_for: 'shoes sandals', reply: 'not found' }, (p) => ({ looking_for: 'shoes sandals', show_products: [refIn(p, 'Leather Sandals')] }));
    check('words the shop does not use are searched again', prompts.length === 2 && refIn(prompts[1], 'Leather Sandals') === 'P1' && o.cards.length === 1, [prompts.length, o.text]);
    o = await ask('iphone charger', { looking_for: 'iphone charger cable', reply: 'We don\'t have it.' });
    check('what the shop does not have costs one AI call', prompts.length === 1, prompts.length);
  } catch (e) {
    console.error(e);
    check('no unexpected error', false, e.stack);
  }
  console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
  finish(failures);
})();
