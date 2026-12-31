// Runs against a real PostgreSQL database. WARNING: it empties that database, so its name must end in "_test".
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';

try { process.loadEnvFile(new URL('../../.env', import.meta.url)); } catch { /* use the environment */ }
const url = process.env.TEST_DATABASE_URL ?? `${process.env.DATABASE_URL}_test`;
if (!new URL(url).pathname.endsWith('_test')) throw new Error('TEST_DATABASE_URL must point to a database ending in "_test".');
Object.assign(process.env, {
  DATABASE_URL: url, DATABASE_SSL: 'false', DEMO_MODE: 'true', PUBLIC_URL: 'http://localhost:5173',
  GOOGLE_CLIENT_ID: 'test-client', GOOGLE_CLIENT_SECRET: 'test-secret', ADMIN_EMAILS: 'boss@example.com', TRUST_PROXY: '0',
  SESSION_IDLE_MINUTES: '30', SESSION_MAX_HOURS: '24',
});

const { pool, one, query } = await import('../src/db.js');
const { setup } = await import('../src/setup.js');
const { createApp } = await import('../src/app.js');
const { config } = await import('../src/config.js');
const { OAuth2Client } = await import('google-auth-library');

// A stand-in for Google: real URL building, fake token exchange.
let person;
const google = new OAuth2Client({ clientId: 'test-client', clientSecret: 'test-secret', redirectUri: 'http://localhost:5173/api/auth/google/callback' });
google.getToken = async ({ code, codeVerifier }) => { assert.ok(code && codeVerifier); return { tokens: { id_token: 'x' } }; };
google.verifyIdToken = async () => ({ getPayload: () => person });

let server, base;
before(async () => {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await setup();
  server = createApp({ googleClient: google }).listen(0);
  base = `http://localhost:${server.address().port}`;
});
after(async () => { server.close(); await pool.end(); });

function browser() {
  const jar = new Map();
  const call = async (method, path, body, headers = { 'X-Requested-With': 'SkinCheck' }) => {
    const res = await fetch(base + path, {
      method, redirect: 'manual',
      headers: { ...headers, ...(body ? { 'Content-Type': 'application/json' } : {}), Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') },
      body: body && JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie()) {
      const [k, ...v] = c.split(';')[0].split('=');
      if (v.join('=')) jar.set(k, v.join('=')); else jar.delete(k);
    }
    return { status: res.status, headers: res.headers, body: await res.json().catch(() => null) };
  };
  return { jar, call, get: (p) => call('GET', p), post: (p, b) => call('POST', p, b ?? {}), put: (p, b) => call('PUT', p, b), patch: (p, b) => call('PATCH', p, b), del: (p) => call('DELETE', p) };
}
let count = 0;
async function member() {
  const b = browser();
  const email = `user${++count}@example.com`;
  const r = await b.post('/api/auth/register', { name: 'Test User', email, password: 'correct horse' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return Object.assign(b, { email });
}
const product = (n, list = 'Water, Salicylic Acid') => ({ name: `Product ${n}`, brand: '', type: 'serum', ingredient_text: list });

test('guests can read ingredients but nothing private', async () => {
  const g = browser();
  assert.ok((await g.get('/api/ingredients')).body.ingredients.length >= 30);
  for (const p of ['/api/profile', '/api/products', '/api/analyses', '/api/routine', '/api/reactions', '/api/recommendations', '/api/admin/users']) {
    assert.equal((await g.get(p)).status, 401, p);
  }
});

test('passwords and session tokens are stored only as hashes', async () => {
  const b = await member();
  const token = b.jar.get('skincheck_session');
  const user = await one('SELECT * FROM users WHERE email = $1', [b.email]);
  assert.match(user.password_hash, /^scrypt\$/);
  assert.ok(!JSON.stringify(user).includes('correct horse'));
  const sessions = await query('SELECT * FROM sessions WHERE user_id = $1', [user.id]);
  assert.equal(sessions.length, 1);
  assert.notEqual(sessions[0].token_hash, token);
  assert.ok(!JSON.stringify((await b.get('/api/auth/me')).body).includes('scrypt'));
});

test('sign in, wrong password, sign out', async () => {
  const b = await member();
  const token = b.jar.get('skincheck_session');
  await b.post('/api/auth/logout');
  assert.equal((await b.get('/api/profile')).status, 401);
  b.jar.set('skincheck_session', token);
  assert.equal((await b.get('/api/profile')).status, 401, 'old token must stop working after sign-out');
  assert.equal((await b.post('/api/auth/login', { email: b.email, password: 'wrong' })).status, 401);
  assert.equal((await b.post('/api/auth/login', { email: b.email.toUpperCase(), password: 'correct horse' })).status, 200);
});

test('requests from other websites are blocked (CSRF)', async () => {
  const b = await member();
  assert.equal((await b.call('POST', '/api/products', product(1), {})).status, 403);
});

async function googleSignIn(b, profile, tamper) {
  const start = await b.get('/api/auth/google');
  assert.equal(start.status, 302);
  const u = new URL(start.headers.get('location'));
  assert.equal(u.hostname, 'accounts.google.com');
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  person = { email_verified: true, nonce: u.searchParams.get('nonce'), ...profile };
  return b.get(`/api/auth/google/callback?code=abc&state=${tamper ?? u.searchParams.get('state')}`);
}

test('Google sign-in: new user, returning user, bad state, unverified email', async () => {
  const b = browser();
  assert.equal((await googleSignIn(b, { sub: 'g1', email: 'new@example.com', name: 'New' })).headers.get('location'), '/profile');
  assert.equal((await b.get('/api/auth/me')).body.user.email, 'new@example.com');
  assert.equal((await googleSignIn(browser(), { sub: 'g1', email: 'new@example.com' })).headers.get('location'), '/');
  assert.equal((await googleSignIn(browser(), { sub: 'g2', email: 'x@example.com' }, 'bad')).headers.get('location'), '/login?error=google');
  assert.equal((await googleSignIn(browser(), { sub: 'g3', email: 'y@example.com', email_verified: false })).headers.get('location'), '/login?error=google');
});

test('Google sign-in takes over an unverified password account', async () => {
  const squatter = await member();
  await googleSignIn(browser(), { sub: 'g4', email: squatter.email });
  assert.equal((await squatter.get('/api/profile')).status, 401);
  assert.equal((await squatter.post('/api/auth/login', { email: squatter.email, password: 'correct horse' })).status, 401);
});

test('ADMIN_EMAILS works only through Google', async () => {
  const fake = browser();
  await fake.post('/api/auth/register', { name: 'Fake', email: 'boss@example.com', password: 'correct horse' });
  assert.equal((await fake.get('/api/admin/users')).status, 403);
  const boss = browser();
  await googleSignIn(boss, { sub: 'g5', email: 'boss@example.com' });
  assert.equal((await boss.get('/api/admin/users')).status, 200);
});

test('free plan limits, and premium removes them', async () => {
  const b = await member();
  const ids = [];
  for (let n = 0; n < 5; n++) ids.push((await b.post('/api/products', product(n))).body.id);
  assert.equal((await b.post('/api/products', product(6))).body.code, 'limit');
  assert.equal((await b.post('/api/analyses', { product_ids: ids.slice(0, 4) })).status, 403);
  const free = await b.post('/api/analyses', { product_ids: ids.slice(0, 3) });
  assert.equal(free.body.result.level, 'caution', 'free users still see every warning');
  assert.equal(free.body.result.detail, null);
  assert.equal((await b.get('/api/routine/plan')).status, 403);

  await b.post('/api/auth/plan', { plan: 'premium' });
  assert.equal((await b.post('/api/products', product(6))).status, 201);
  const pro = await b.post('/api/analyses', { product_ids: ids });
  assert.equal(pro.body.result.detail.matrix[0].productIds.length, 5);
  assert.equal((await b.post('/api/routine/plan')).status, 200);
  await b.post('/api/auth/plan', { plan: 'free' });
  assert.equal((await b.get(`/api/analyses/${pro.body.id}`)).body.result.detail, null);
});

test('two quick clicks cannot pass the product limit', async () => {
  const b = await member();
  const r = await Promise.all(Array.from({ length: 9 }, (_, n) => b.post('/api/products', product(n))));
  assert.equal(r.filter((x) => x.status === 201).length, 5);
});

test('users cannot touch each other\'s data', async () => {
  const [a, b] = [await member(), await member()];
  const id = (await a.post('/api/products', product(1))).body.id;
  const id2 = (await a.post('/api/products', product(2))).body.id;
  assert.equal((await b.get(`/api/products/${id}`)).status, 404);
  assert.equal((await b.put(`/api/products/${id}`, product(9))).status, 404);
  assert.equal((await b.del(`/api/products/${id}`)).status, 404);
  assert.equal((await b.post('/api/analyses', { product_ids: [id, id2] })).status, 404);
  assert.equal((await b.post('/api/routine/steps', { period: 'morning', product_id: id })).status, 404);
  assert.equal((await b.post('/api/reactions', { occurred_on: '2025-01-01', product_id: id, severity: 'mild', symptoms: ['redness'] })).status, 404);
});

test('profile, recommendations, routine order and diary', async () => {
  const b = await member();
  assert.equal((await b.put('/api/profile', { skin_type: 'purple', concerns: [], irritants: [] })).status, 400);
  await b.put('/api/profile', { skin_type: 'oily', concerns: ['acne'], irritants: [] });
  assert.equal((await b.get('/api/recommendations')).body.productGuide.length, 4);
  for (const [custom_name, step_type] of [['SPF', 'sunscreen'], ['Wash', 'cleanser'], ['Cream', 'moisturizer']]) {
    assert.equal((await b.post('/api/routine/steps', { period: 'morning', custom_name, step_type })).status, 201);
  }
  let steps = (await b.get('/api/routine')).body.steps;
  assert.deepEqual(steps.map((s) => s.name), ['Wash', 'Cream', 'SPF']);
  await b.put('/api/routine/order', { period: 'morning', ids: steps.map((s) => s.id).reverse() });
  steps = (await b.get('/api/routine')).body.steps;
  assert.deepEqual(steps.map((s) => s.name), ['SPF', 'Cream', 'Wash']);
  assert.equal((await b.patch(`/api/routine/steps/${steps[0].id}`, { frequency: 'days', days: [1] })).status, 403);
  const today = new Date().toISOString().slice(0, 10);
  assert.equal((await b.post('/api/reactions', { occurred_on: today, severity: 'mild', symptoms: ['redness'] })).status, 201);
  assert.equal((await b.post('/api/reactions', { occurred_on: '2999-01-01', severity: 'mild', symptoms: ['redness'] })).status, 400);
  assert.equal((await b.get('/api/reactions')).body.items[0].occurred_on, today);
});

test('a new account appears on the admin page', async () => {
  const alice = await member();
  const demo = browser();
  await demo.post('/api/demo/switch', { role: 'admin' });
  const find = async () => (await demo.get('/api/admin/users')).body.users.find((u) => u.name === 'Test User' && u.email.endsWith('@example.com') && !u.is_demo);

  config.demoAdminLimited = false;   // on your own computer
  const { users } = (await demo.get('/api/admin/users')).body;
  const row = users.find((u) => u.email === alice.email);
  assert.equal(users[0].email, alice.email, 'newest account first');
  assert.equal(row.can_manage, true);
  assert.equal((await demo.patch(`/api/admin/users/${row.id}`, { role: 'premium' })).status, 200);
  assert.equal((await alice.get('/api/auth/me')).body.user.role, 'premium');

  config.demoAdminLimited = true;    // on a public website
  const hidden = await find();
  assert.equal(hidden.id, row.id);
  assert.equal(hidden.email, 'u•••@example.com');
  assert.equal(hidden.can_manage, false);
  config.demoAdminLimited = false;
});

test('admin: on a public website the demo admin cannot change real accounts; new ingredients update saved products', async (t) => {
  config.demoAdminLimited = true;
  t.after(() => { config.demoAdminLimited = false; });
  const user = await member();
  const { id } = (await user.post('/api/products', product(1, 'Water, Snail Secretion Filtrate'))).body;
  const real = await one('SELECT id FROM users WHERE email = $1', [user.email]);

  const demo = browser();
  await demo.post('/api/demo/switch', { role: 'admin' });
  assert.equal((await demo.patch(`/api/admin/users/${real.id}`, { status: 'suspended' })).status, 404);
  assert.equal((await demo.del(`/api/admin/users/${real.id}`)).status, 404);

  const ing = { inci_name: 'Snail Secretion Filtrate', common_name: 'Snail Mucin', functions: ['Hydrating'], description: 'Test.', source_name: 'Test', source_url: 'https://example.com' };
  assert.equal((await demo.post('/api/admin/ingredients', ing)).status, 403);
  const [rule] = (await demo.get('/api/admin/rules')).body.rules;
  assert.equal((await demo.patch(`/api/admin/rules/${rule.id}`, { enabled: false })).status, 403);

  config.demoAdminLimited = false;
  assert.equal((await user.post('/api/admin/ingredients', ing)).status, 403);
  assert.equal((await user.get(`/api/products/${id}`)).body.product.known, 1);
  assert.equal((await demo.post('/api/admin/ingredients', ing)).status, 201);
  assert.equal((await user.get(`/api/products/${id}`)).body.product.known, 2);
  assert.equal((await demo.post('/api/admin/ingredients', { ...ing, inci_name: 'Other', common_name: 'Niacinamide' })).status, 409);
  assert.equal((await demo.post('/api/admin/ingredients', { ...ing, inci_name: 'Bad', common_name: 'Bad', source_url: 'javascript:alert(1)' })).status, 400);
});

test('admin sign-in history', async () => {
  await query('DELETE FROM admin_sign_ins');
  const history = async (b) => (await b.get('/api/admin/sign-ins')).body.items;
  const signIn = async (email) => { const b = browser(); assert.equal((await b.post('/api/auth/login', { email, password: 'correct horse' })).status, 200); return b; };
  const alice = await member();
  assert.equal((await alice.get('/api/admin/sign-ins')).status, 403);
  const { id } = await one('SELECT id FROM users WHERE email = $1', [alice.email]);

  const demo = browser();
  await demo.post('/api/demo/switch', { role: 'admin' });
  assert.equal((await demo.patch(`/api/admin/users/${id}`, { role: 'admin' })).status, 200);
  assert.equal((await alice.get('/api/auth/me')).body.user, null, 'becoming an admin needs a fresh sign-in');

  const first = await signIn(alice.email);
  assert.equal((await history(first))[0].ended_at, null);
  await first.post('/api/auth/logout');
  const second = await signIn(alice.email);
  await query("UPDATE sessions SET last_seen_at = now() - interval '45 minutes', created_at = now() - interval '50 minutes' WHERE user_id = $1", [id]);
  const rows = (await history(demo)).filter((x) => x.email === alice.email);
  assert.deepEqual(rows.map((x) => x.end_reason), ['expired', 'signed_out']);
  assert.ok(Math.abs(new Date() - new Date(rows[0].ended_at) - 15 * 60_000) < 5000, 'ended when the 30 minutes ran out');
  assert.equal((await second.get('/api/profile')).status, 401);

  await signIn(alice.email);
  assert.equal((await demo.del(`/api/admin/users/${id}`)).status, 200);
  const last = (await history(demo)).find((x) => x.email === alice.email);
  assert.equal(last.end_reason, 'deleted', 'history stays after the account is deleted');
  config.demoAdminLimited = true;
  assert.ok((await history(demo)).every((x) => x.is_demo), 'visitors never see real admins');
  config.demoAdminLimited = false;
});

test('suspending a user signs them out', async () => {
  const user = await member();
  const boss = browser();
  await googleSignIn(boss, { sub: 'g5', email: 'boss@example.com' });
  const { id } = await one('SELECT id FROM users WHERE email = $1', [user.email]);
  assert.equal((await boss.patch(`/api/admin/users/${id}`, { status: 'suspended' })).status, 200);
  assert.equal((await user.get('/api/profile')).status, 401);
  assert.equal((await user.post('/api/auth/login', { email: user.email, password: 'correct horse' })).status, 403);
});

test('role switcher and account deletion', async () => {
  const b = browser();
  for (const role of ['free', 'premium', 'admin']) {
    await b.post('/api/demo/switch', { role });
    assert.equal((await b.get('/api/auth/me')).body.user.role, role);
  }
  assert.equal((await b.del('/api/auth/account')).status, 400);
  await b.post('/api/demo/switch', { role: 'guest' });
  assert.equal((await b.get('/api/auth/me')).body.user, null);
  const u = await member();
  await u.post('/api/products', product(1));
  assert.equal((await u.del('/api/auth/account')).status, 200);
  assert.equal(await one('SELECT id FROM users WHERE email = $1', [u.email]), null);
});

const age = (email, column, amount) => query(
  `UPDATE sessions SET ${column} = ${column} - $2::interval WHERE user_id = (SELECT id FROM users WHERE email = $1)`, [email, amount]);

test('session expires after 30 minutes without activity', async () => {
  const alice = await member();
  await age(alice.email, 'last_seen_at', '29 minutes');
  assert.equal((await alice.get('/api/profile')).status, 200);
  await age(alice.email, 'last_seen_at', '29 minutes');
  assert.equal((await alice.get('/api/profile')).status, 200, 'activity restarts the 30 minutes');
  await age(alice.email, 'last_seen_at', '31 minutes');
  const token = alice.jar.get('skincheck_session');
  const r = await alice.get('/api/profile');
  assert.deepEqual([r.status, r.body.code], [401, 'expired']);
  assert.equal(alice.jar.has('skincheck_session'), false, 'the cookie is removed');
  alice.jar.set('skincheck_session', token);
  assert.equal((await alice.get('/api/auth/me')).body.expired, true);
  assert.equal((await alice.get('/api/profile')).status, 401);
});

test('session always ends after 24 hours, even with activity', async () => {
  const alice = await member();
  await age(alice.email, 'expires_at', '23 hours 50 minutes');
  const r = await alice.get('/api/profile');
  assert.equal(r.status, 200);
  const [, max] = r.headers.get('x-session-left').split(',').map(Number);
  assert.ok(max <= 600 && max > 590);
  await age(alice.email, 'expires_at', '10 minutes');
  assert.equal((await alice.get('/api/profile')).status, 401);
});

test('checking the session does not extend it, but activity does', async () => {
  const alice = await member();
  const left = (r) => Number(r.headers.get('x-session-left').split(',')[0]);
  await age(alice.email, 'last_seen_at', '20 minutes');
  assert.ok(left(await alice.get('/api/auth/session')) <= 600);
  assert.ok(left(await alice.get('/api/auth/session')) <= 600);
  assert.ok(left(await alice.post('/api/auth/session')) > 1790);
  assert.equal(left(await alice.post('/api/demo/expire')), 20);
  assert.ok(left(await alice.get('/api/auth/session')) <= 20);
});

test('admins use only the admin dashboard', async () => {
  const demo = browser();
  await demo.post('/api/demo/switch', { role: 'admin' });
  assert.equal((await demo.get('/api/admin/stats')).status, 200);
  for (const p of ['/api/profile', '/api/products', '/api/analyses', '/api/routine', '/api/reactions', '/api/recommendations']) {
    assert.equal((await demo.get(p)).status, 403, p);
  }
});

test('on plain HTTP the page is not forced to HTTPS', async () => {
  const { headers } = await browser().get('/api/health');
  assert.doesNotMatch(headers.get('content-security-policy'), /upgrade-insecure-requests/);
  assert.equal(headers.get('strict-transport-security'), null);
});
