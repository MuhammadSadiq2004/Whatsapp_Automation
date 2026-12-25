// A stand-in for the Supabase client, backed by a real in-memory Postgres
// (PGlite + pgvector). Supports the query-builder calls the backend uses.
const { PGlite } = require('@electric-sql/pglite');
const { vector } = require('@electric-sql/pglite-pgvector');
const fs = require('fs');

const createFakeSupabase = (migrationFiles) => {
  const db = new PGlite({ extensions: { vector } });
  const ready = (async () => {
    for (const file of migrationFiles) await db.exec(fs.readFileSync(file, 'utf8'));
  })();

  const ident = (name) => {
    if (!/^[a-z_][a-z0-9_]*$/i.test(name)) throw new Error(`bad identifier ${name}`);
    return `"${name}"`;
  };
  // Postgres array columns (text[]) take an array literal; other objects are jsonb
  const PG_ARRAY_COLUMNS = new Set(['tags', 'events']);
  // Like Supabase's default: a select returns at most 1000 rows, whatever .limit() asks
  const MAX_ROWS = 1000;
  const arrayLiteral = (list) => '{' + list.map((x) => JSON.stringify(String(x))).join(',') + '}';
  const toParam = (v, col) => {
    if (Array.isArray(v) && PG_ARRAY_COLUMNS.has(col)) return arrayLiteral(v);
    return v && typeof v === 'object' && !(v instanceof Date) ? JSON.stringify(v) : v;
  };
  const normalise = (row) => {
    const out = {};
    for (const [k, v] of Object.entries(row)) out[k] = v instanceof Date ? v.toISOString() : v;
    return out;
  };

  class Query {
    constructor(table) {
      this.table = table;
      this.op = 'select';
      this.cols = '*';
      this.filters = [];
      this.orders = [];
      this.limitN = null;
      this.mode = 'many';
      this.returning = false;
    }
    select(cols = '*', opts = {}) {
      if (this.op === 'select') { this.cols = cols; this.countOnly = !!(opts.head && opts.count); }
      else this.returning = true;
      return this;
    }
    insert(rows) { this.op = 'insert'; this.rows = Array.isArray(rows) ? rows : [rows]; return this; }
    upsert(rows, opts = {}) { this.op = 'upsert'; this.rows = Array.isArray(rows) ? rows : [rows]; this.onConflict = opts.onConflict; this.keep = opts.ignoreDuplicates; return this; }
    update(patch) { this.op = 'update'; this.patch = patch; return this; }
    delete() { this.op = 'delete'; return this; }
    eq(col, val) { this.filters.push([col, val]); return this; }
    gte(col, val) { this.filters.push([col, val, '>=']); return this; }
    lte(col, val) { this.filters.push([col, val, '<=']); return this; }
    lt(col, val) { this.filters.push([col, val, '<']); return this; }
    in(col, list) { this.filters.push([col, list, 'in']); return this; }
    is(col, val) { this.filters.push([col, val]); return this; }
    neq(col, val) { this.filters.push([col, val, '<>']); return this; }
    /** Only the form the backend uses: "name.ilike.%tee%,description.ilike.%tee%" */
    or(text) { this.orFilter = text.split(',').map((part) => part.match(/^(\w+)\.ilike\.(.*)$/).slice(1)); return this; }
    order(col, { ascending = true, nullsFirst } = {}) {
      const nulls = nullsFirst === undefined ? '' : nullsFirst ? ' NULLS FIRST' : ' NULLS LAST';
      this.orders.push(`${ident(col)} ${ascending ? 'ASC' : 'DESC'}${nulls}`);
      return this;
    }
    limit(n) { this.limitN = n; return this; }
    range(from, to) { this.offsetN = from; this.limitN = to - from + 1; return this; }
    single() { this.mode = 'single'; return this; }
    maybeSingle() { this.mode = 'maybe'; return this; }
    then(resolve, reject) { return this.exec().then(resolve, reject); }

    build() {
      const params = [];
      const p = (v, col) => { params.push(toParam(v, col)); return `$${params.length}`; };
      // Built on demand so its parameters are numbered after any SET parameters
      const whereClause = () => {
        const all = this.filters.map(([c, v, op = '=']) => (v === null ? `${ident(c)} IS NULL` : op === 'in' ? (v.length ? `${ident(c)} IN (${v.map((x) => p(x)).join(', ')})` : 'FALSE') : `${ident(c)} ${op} ${p(v)}`));
        if (this.orFilter) all.push(`(${this.orFilter.map(([c, v]) => `${ident(c)} ILIKE ${p(v)}`).join(' OR ')})`);
        return all.length ? ' WHERE ' + all.join(' AND ') : '';
      };
      const ret = this.returning ? ' RETURNING *' : '';
      const t = ident(this.table);
      switch (this.op) {
        case 'select': {
          if (this.countOnly) return [`SELECT count(*)::int AS count FROM ${t}${whereClause()}`, params];
          const cols = this.cols.trim() === '*' ? '*' : this.cols.split(',').map((c) => ident(c.trim())).join(', ');
          return [`SELECT ${cols} FROM ${t}${whereClause()}${this.orders.length ? ' ORDER BY ' + this.orders.join(', ') : ''}${` LIMIT ${Math.min(Number(this.limitN) || MAX_ROWS, MAX_ROWS)}`}${this.offsetN ? ` OFFSET ${Number(this.offsetN)}` : ''}`, params];
        }
        case 'insert':
        case 'upsert': {
          const cols = [...new Set(this.rows.flatMap((r) => Object.keys(r)))];
          const values = this.rows.map((r) => `(${cols.map((c) => (c in r ? p(r[c], c) : 'DEFAULT')).join(', ')})`).join(', ');
          let sql = `INSERT INTO ${t} (${cols.map(ident).join(', ')}) VALUES ${values}`;
          if (this.op === 'upsert') {
            const conflict = this.onConflict.split(',').map((c) => c.trim());
            const updates = cols.filter((c) => !conflict.includes(c)).map((c) => `${ident(c)} = EXCLUDED.${ident(c)}`);
            sql += ` ON CONFLICT (${conflict.map(ident).join(', ')}) DO ${updates.length && !this.keep ? 'UPDATE SET ' + updates.join(', ') : 'NOTHING'}`;
          }
          return [sql + ret, params];
        }
        case 'update': {
          const sets = Object.entries(this.patch).map(([c, v]) => `${ident(c)} = ${p(v, c)}`).join(', ');
          return [`UPDATE ${t} SET ${sets}${whereClause()}${ret}`, params];
        }
        case 'delete':
          return [`DELETE FROM ${t}${whereClause()}${ret}`, params];
        default:
          throw new Error(`unsupported op ${this.op}`);
      }
    }

    async exec() {
      await ready;
      try {
        const [sql, params] = this.build();
        const result = await db.query(sql, params);
        if (this.countOnly) return { data: null, count: result.rows[0].count, error: null };
        const rows = result.rows.map(normalise);
        if (this.mode === 'single') {
          if (rows.length !== 1) return { data: null, error: { code: 'PGRST116', message: `expected 1 row, got ${rows.length}` } };
          return { data: rows[0], error: null };
        }
        if (this.mode === 'maybe') {
          if (rows.length > 1) return { data: null, error: { code: 'PGRST116', message: 'multiple rows' } };
          return { data: rows[0] || null, error: null };
        }
        return { data: (this.op === 'select' || this.returning) ? rows : null, error: null };
      } catch (e) {
        return { data: null, error: { code: e.code, message: e.message } };
      }
    }
  }

  // Private file storage, kept in memory: "bucket/path" -> { data, contentType }
  const files = new Map();
  const storage = {
    from: (bucket) => ({
      upload: async (path, data, { contentType } = {}) => {
        files.set(`${bucket}/${path}`, { data, contentType });
        return { data: { path }, error: null };
      },
      remove: async (paths) => { paths.forEach((p) => files.delete(`${bucket}/${p}`)); return { data: [], error: null }; },
      createSignedUrls: async (paths) => ({
        data: paths.map((path) => {
          const file = files.get(`${bucket}/${path}`);
          return { path, signedUrl: file ? `data:${file.contentType};base64,${file.data.toString('base64')}` : null, error: file ? null : 'Not found' };
        }),
        error: null
      })
    })
  };

  const rpc = async (name, args) => {
    await ready;
    const names = Object.keys(args);
    try {
      const { rows } = await db.query(`SELECT * FROM ${ident(name)}(${names.map((n, i) => `${ident(n)} => $${i + 1}`).join(', ')})`, Object.values(args));
      // Like Supabase: a function that returns one value gives that value, one that returns a table gives rows
      const scalar = rows.length === 1 && Object.keys(rows[0]).join() === name;
      return { data: scalar ? rows[0][name] : rows, error: null };
    } catch (e) {
      return { data: null, error: { code: e.code, message: e.message } };
    }
  };

  // Supabase Auth, kept in memory. Tokens look like its JWTs but aren't signed.
  const logins = new Map(); // email -> { id, email, password_hash, app_metadata, identities }
  const sessions = new Map(); // token -> email
  const emails = []; // reset emails "sent"
  const err = (code, status = 400) => ({ data: { user: null }, error: { code, status, message: code } });
  const byId = (id) => [...logins.values()].find((u) => u.id === id);
  let nextId = 1;
  const startSession = (email, method) => {
    const token = ['x', Buffer.from(JSON.stringify({ n: nextId++, amr: [{ method }] })).toString('base64url'), 'y'].join('.');
    sessions.set(token, email);
    return token;
  };
  const hash = (password) => require('bcrypt').hashSync(password, 4);
  const auth = {
    admin: {
      createUser: async ({ email, password, password_hash, app_metadata }) => {
        if (logins.has(email)) return err('email_exists', 422);
        const user = { id: `auth-${nextId++}`, email, password_hash: password_hash || hash(password), app_metadata: { ...app_metadata }, identities: [] };
        logins.set(email, user);
        return { data: { user }, error: null };
      },
      updateUserById: async (id, { password, app_metadata }) => {
        const user = byId(id);
        if (!user) return err('user_not_found', 404);
        if (password) {
          user.password_hash = hash(password);
          for (const [t, e] of sessions) if (e === user.email) sessions.delete(t); // as the real one does
        }
        Object.assign(user.app_metadata, app_metadata);
        return { data: { user }, error: null };
      },
      generateLink: async ({ email }) => (logins.has(email) ? { data: { user: logins.get(email) }, error: null } : err('user_not_found', 404)),
      signOut: async (token) => {
        const email = sessions.get(token);
        for (const [t, e] of sessions) if (e === email) sessions.delete(t);
        return { error: null };
      }
    },
    signInWithPassword: async ({ email, password }) => {
      const user = logins.get(email);
      return user && require('bcrypt').compareSync(password, user.password_hash) ? { data: { user }, error: null } : err('invalid_credentials');
    },
    resetPasswordForEmail: async (email, { redirectTo }) => {
      if (logins.has(email)) emails.push({ to: email, redirectTo, token: startSession(email, 'recovery') });
      return { error: null };
    },
    getUser: async (token) => (sessions.has(token) ? { data: { user: logins.get(sessions.get(token)) }, error: null } : err('bad_jwt', 403))
  };
  /** What happens when someone comes back from Google: Supabase finds or makes their login */
  const googleSignIn = async (email, name = 'Google Person') => {
    if (!logins.has(email)) await auth.admin.createUser({ email, password: `unset-${nextId}` });
    logins.get(email).identities.push({ provider: 'google', identity_data: { email, email_verified: true, full_name: name } });
    return startSession(email, 'oauth');
  };

  const client = { from: (table) => new Query(table), storage, rpc, auth };
  client.authClient = () => client;
  return { client, db, ready, files, logins, emails, googleSignIn, startSession };
};

module.exports = { createFakeSupabase };
