// Runs every database migration on an in-memory Postgres, twice, then checks
// the rules the backend relies on.
const { finish } = require('./isolate');
const fs = require('fs');
const path = require('path');
const { PGlite } = require('@electric-sql/pglite');
const { vector } = require('@electric-sql/pglite-pgvector');

const dir = path.join(__dirname, '..', 'migrations');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${detail}`}`);
  if (!cond) failures++;
};

(async () => {
  const db = new PGlite({ extensions: { vector } });
  const expectError = async (name, q, params, pattern) => {
    try { await db.query(q, params); check(name, false, 'no error'); }
    catch (e) { check(name, pattern.test(e.message), e.message); }
  };
  // Supabase has these roles already
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');

  // Customers who already wrote before campaigns existed become contacts
  for (const f of files.filter((f) => f < '005')) await db.exec(read(f));
  await db.query(`INSERT INTO chatbot_conversations (user_uuid, contact_phone, contact_name, last_inbound_at)
                  VALUES ('a','923001234567','Ali', now()), ('a','dashboard-test',null,now()), ('b','923001234567',null,now())`);
  for (const f of files.filter((f) => f >= '005')) await db.exec(read(f));
  const contacts = (await db.query('SELECT name, opted_in FROM contacts ORDER BY user_uuid')).rows;
  check('005 turns existing customers into contacts, without the test chat',
    contacts.length === 2 && contacts[0].name === 'Ali' && contacts.every((c) => c.opted_in), JSON.stringify(contacts));

  for (const f of files) await db.exec(read(f));
  check('all migrations can be run again safely', true);

  const chat = (await db.query(`SELECT id FROM chatbot_conversations WHERE user_uuid = 'b'`)).rows[0].id;
  const addTicket = `INSERT INTO tickets (user_uuid, conversation_id, contact_phone, summary, category) VALUES ('b',$1,'1','x',$2)`;
  await db.query(addTicket, [chat, 'delivery']);
  await expectError('only one open complaint per chat', addTicket, [chat, 'delivery'], /uq_tickets_one_open/);
  await db.query(`UPDATE tickets SET status = 'resolved'`);
  await db.query(addTicket, [chat, 'delivery']);
  check('a new complaint can be opened after the old one is resolved', true);
  await db.query(`UPDATE tickets SET status = 'resolved'`);
  await expectError('unknown complaint category rejected', addTicket, [chat, 'nonsense'], /check constraint/);

  const open = (await db.query(`SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    AND (NOT rowsecurity OR has_table_privilege('anon', 'public.' || quote_ident(tablename), 'SELECT')
         OR has_table_privilege('authenticated', 'public.' || quote_ident(tablename), 'SELECT'))`)).rows;
  check('no table can be read with the public Supabase key', open.length === 0, JSON.stringify(open));
  const callable = (await db.query(`SELECT proname FROM pg_proc p WHERE pronamespace = 'public'::regnamespace AND (proname LIKE 'billing\\_%' OR proname = 'match_embeddings' OR proname LIKE '%product\\_images%')
    AND (has_function_privilege('anon', p.oid, 'EXECUTE') OR has_function_privilege('authenticated', p.oid, 'EXECUTE') OR NOT has_function_privilege('service_role', p.oid, 'EXECUTE'))`)).rows;
  check('no database function can be called with the public Supabase key', callable.length === 0, JSON.stringify(callable));


  const t = 'owner@example.com';
  await db.query(`INSERT INTO users (email, password_hash, display_name, phone, company, user_type, account_type, description, role, agreed_to_terms)
                  VALUES ($1,'hash','Owner',null,null,'Business Owner','Free',null,'owner',true)`, [t]);
  const doc = (await db.query(`INSERT INTO documents (user_uuid, file_name, file_type, file_size, file_url, status)
                               VALUES ($1,'catalog.json','json',123,null,'processing') RETURNING id`, [t])).rows[0];
  const emb = '[' + Array.from({ length: 384 }, (_, i) => (i % 7) / 10).join(',') + ']';
  await db.query(`INSERT INTO embeddings (user_uuid, document_id, content, chunk_index, embedding, metadata)
                  VALUES ($1,$2,'Paracetamol 500mg',0,$3,'{}')`, [t, doc.id, emb]);
  const back = (await db.query(`SELECT embedding FROM embeddings`)).rows[0].embedding;
  const parsed = typeof back === 'string' ? JSON.parse(back) : back;
  check('embedding stored from "[..]" string and readable as 384 numbers (ragService parses it)', Array.isArray(parsed) && parsed.length === 384, typeof back);
  await expectError('wrong embedding size rejected', `INSERT INTO embeddings (user_uuid, content, embedding) VALUES ($1,'x','[1,2,3]')`, [t], /dimensions/);

  await db.query(`INSERT INTO products (user_uuid, name, description, price, stock_quantity, image_url, metadata) VALUES ($1,'Vitamin C','x',6.00,0,null,'{}')`, [t]);
  const order = (await db.query(`INSERT INTO orders (user_uuid, contact, quantity, description, total_price, status)
                                 VALUES ($1,'923001234567',2,'2x Vitamin C',12.00,'pending') RETURNING id, updated_at`, [t])).rows[0];
  await new Promise((r) => setTimeout(r, 20));
  const upd = (await db.query(`UPDATE orders SET status='completed' WHERE id=$1 AND user_uuid=$2 RETURNING updated_at`, [order.id, t])).rows[0];
  check('order status update + updated_at trigger', upd && upd.updated_at > order.updated_at);
  await expectError('unknown order status rejected', `UPDATE orders SET status='shipped-to-mars' WHERE id=$1`, [order.id], /check constraint/);
  await expectError('non-UUID order id gives 22P02 (handled as 404)', `UPDATE orders SET status='completed' WHERE id=$1`, ['abc'], /invalid input syntax for type uuid/);

  const conv = (await db.query(`INSERT INTO chatbot_conversations (user_uuid, contact_phone, state, order_data, last_message_at)
                                VALUES ($1,'923001234567','idle','{}',now()) RETURNING id`, [t])).rows[0];
  await expectError('one conversation per account + customer', `INSERT INTO chatbot_conversations (user_uuid, contact_phone) VALUES ($1,'923001234567')`, [t], /unique/);
  await db.query(`INSERT INTO chatbot_messages (conversation_id, user_uuid, sender, direction, body, intent, message_type)
                  VALUES ($1,$2,'923001234567@s.whatsapp.net','incoming','hi',null,'text'),
                         ($1,$2,'923001234567@s.whatsapp.net','outgoing','hello','general','text')`, [conv.id, t]);
  check('messages in both directions saved', (await db.query(`SELECT count(*)::int AS n FROM chatbot_messages`)).rows[0].n === 2);

  await db.query(`DELETE FROM documents WHERE id=$1`, [doc.id]);
  check('deleting a document removes its embeddings', (await db.query(`SELECT count(*)::int AS n FROM embeddings`)).rows[0].n === 0);

  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})().catch((e) => { console.error(e); process.exit(1); });
