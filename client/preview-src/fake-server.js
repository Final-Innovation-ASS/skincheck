// PREVIEW ONLY. Answers the client's /api requests inside the browser. Accounts are kept in this browser's
// storage, with the password hashed (PBKDF2), so signing out and in again works.
// The real server is in /server: it has the database, sign-in, hashing and security checks.
// The rule engine and starter data below are the real ones, imported from /server.
import { matchList, normalise } from '../../server/src/analysis/parse.js';
import { checkIngredients } from '../../server/src/analysis/check.js';
import { activeMatrix, analyse } from '../../server/src/analysis/compatibility.js';
import { recommend } from '../../server/src/analysis/recommend.js';
import { checkRoutine, planRoutine, typeOrder } from '../../server/src/analysis/routine.js';
import { limitsFor, PLANS } from '../../server/src/plans.js';
import { ingredients as seedIngredients } from '../../server/src/seed/ingredients.js';
import { rules as seedRules } from '../../server/src/seed/rules.js';
import { demoData, EXTRAS, PERSONAS } from '../../server/src/seed/demo-data.js';

let lastId = 0;
const newId = () => `p${++lastId}`;
const now = () => new Date().toISOString();
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toLocaleDateString('en-CA');
const fail = (status, message, code) => { throw Object.assign(new Error(message), { status, code }); };
const find = (list, id, what) => list.find((x) => String(x.id) === id) ?? fail(404, `${what} not found.`);
const without = (list, id) => list.filter((x) => String(x.id) !== id);

let ingredients = seedIngredients.map(({ source, ...x }, n) => ({ ...x, id: n + 1, source_name: source[0], source_url: source[1], source_checked: false }));
let rules = seedRules.map(({ source, ...r }, n) => ({ ...r, id: n + 1, enabled: true, source_name: source[0], source_url: source[1] }));
let users = [];
let user = null;
let session = null;   // { started, lastSeen }
const IDLE = 30 * 60;
const MAX = 24 * 3600;
const timeLeft = () => [Math.ceil(IDLE - (Date.now() - session.lastSeen) / 1000), Math.ceil(MAX - (Date.now() - session.started) / 1000)];
let adminLog = [];
const signIn = (u, reason = 'signed_out') => {
  const open = adminLog.find((x) => !x.ended_at);
  if (open) Object.assign(open, { ended_at: now(), end_reason: reason });
  if (u?.role === 'admin') adminLog.unshift({ id: Date.now(), name: u.name, email: u.email, is_demo: u.is_demo, signed_in_at: now(), ended_at: null, end_reason: null });
  user = u; session = u && { started: Date.now(), lastSeen: Date.now() };
};

const nameMap = () => new Map(ingredients.flatMap((x) => [x.inci_name, x.common_name, ...x.aliases].map((n) => [normalise(n), x])));
const withItems = (p, names) => ({ ...p, items: matchList(p.ingredient_text, names) });
const context = () => ({ rules: rules.filter((r) => r.enabled), profile: user.profile, nameMap: nameMap() });
const summary = ({ items, ...p }) => ({
  ...p, known: items.filter((x) => x.ingredient).length, total: items.length,
  actives: [...new Set(items.filter((x) => x.ingredient?.active_group).map((x) => x.ingredient.common_name))],
});

function account(name, email, role, is_demo) {
  const u = { id: newId(), name, email, role, is_demo, status: 'active', created_at: now(), password: null, profile: null, products: [], steps: [], reactions: [], analyses: [] };
  users.push(u);
  return u;
}
function reset() {
  users = users.filter((u) => !u.is_demo);   // accounts people created stay, like on the real website
  for (const [email, name, role] of EXTRAS) account(name, email, role, true);
  for (const [role, { name, email }] of Object.entries(PERSONAS)) {
    const u = account(name, email, role, true);
    if (role === 'admin') continue;
    const d = demoData(role);
    u.profile = d.profile;
    u.products = d.products.map(([n, type, ingredient_text]) => ({ id: newId(), name: n, brand: 'Example Brand', type, ingredient_text, created_at: now() }));
    const idOf = (n) => u.products.find((p) => p.name === n)?.id ?? null;
    u.steps = d.steps.map(([period, product, custom_name, type, frequency = 'daily']) => ({ id: newId(), period, product_id: idOf(product), custom_name, type, frequency, days: [] }));
    u.reactions = d.reactions.map((r) => ({ id: newId(), occurred_on: daysAgo(r.daysAgo), product_id: idOf(r.product), product_name: r.product, severity: r.severity, symptoms: r.symptoms, note: r.note }));
  }
}

// ---- Password hash and storage ----
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function hash(password, salt = hex(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 210_000 }, key, 256);
  return `${salt}:${hex(bits)}`;
}
const matches = async (password, saved) => Boolean(saved) && await hash(password, saved.split(':')[0]) === saved;

const KEY = 'skincheck-preview-1';
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ lastId, users, ingredients, rules, session, adminLog, userId: user?.id }));
  } catch { /* storage is blocked: the preview still works until the page is refreshed */ }
}
function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (!d) return false;
    ({ lastId, users, ingredients, rules, session, adminLog = [] } = d);
    user = users.find((u) => u.id === d.userId) ?? null;
    if (!user) session = null;
    return true;
  } catch {
    return false;
  }
}

function checkList(text) {
  const items = matchList(text, nameMap());
  if (!items.length) fail(400, 'Paste at least one ingredient.');
  if (items.length === 1 && !items[0].ingredient) fail(400, 'This looks like a product name. Paste the full ingredient list from the label instead.');
  return items;
}
function patterns() {
  const names = nameMap();
  const found = new Map();
  for (const id of new Set(user.reactions.map((r) => r.product_id).filter(Boolean))) {
    const product = user.products.find((p) => p.id === id);
    if (product) for (const name of summary(withItems(product, names)).actives) found.set(name, (found.get(name) ?? 0) + 1);
  }
  return [...found].filter(([, n]) => n > 1).map(([name, products]) => ({ name, products }));
}
function saveIngredient(id, body) {
  const names = nameMap();
  const clash = [body.inci_name, body.common_name, ...body.aliases].some((n) => names.has(normalise(n)) && names.get(normalise(n)).id !== id);
  if (clash) fail(409, 'One of these names already belongs to another ingredient.');
  const entry = { ...body, id: id ?? Math.max(...ingredients.map((x) => x.id)) + 1, active_group: body.active_group || null };
  ingredients = [...ingredients.filter((x) => x.id !== id), entry].sort((a, b) => a.common_name.localeCompare(b.common_name));
}
const timing = ({ frequency, days }) => ({ frequency, days: frequency === 'days' ? [...days].sort() : [] });

// "METHOD /path" -> answer. ":id" matches one part of the path.
const open = {
  'GET /auth/me': () => ({ user: user && { ...user, password: undefined, has_password: Boolean(user.password), has_profile: Boolean(user.profile), limits: limitsFor(user) }, session: session && { started_at: session.started, ends_at: session.started + MAX * 1000 }, expired: false, demoAdminLimited: false, plans: { free: PLANS.free, premium: PLANS.premium }, demoMode: true, googleEnabled: false }),
  'POST /auth/register': async (b) => {
    const email = b.email.trim().toLowerCase();
    if (users.some((u) => u.email === email)) fail(409, 'This email already has an account. Try signing in instead.');
    const password = await hash(b.password);
    signIn(account(b.name.trim(), email, 'free', false));
    user.password = password;
  },
  'POST /auth/login': async (b) => {
    const found = users.find((u) => u.email === b.email.trim().toLowerCase());
    if (!await matches(b.password, found?.password)) fail(401, 'Email or password is incorrect.');
    if (found.status !== 'active') fail(403, 'This account is suspended. Please contact an admin.');
    signIn(found);
  },
  'POST /auth/logout': () => { signIn(null); },
  'GET /auth/session': () => ({ active: Boolean(user) }),
  'POST /demo/switch': ({ role }) => {
    if (role === 'guest') { signIn(null); return; }
    signIn(users.find((u) => u.email === PERSONAS[role].email) ?? account(PERSONAS[role].name, PERSONAS[role].email, role, true));
    Object.assign(user, { role, status: 'active' });
  },
  'POST /demo/reset': () => { const email = user?.email; reset(); user = users.find((u) => u.email === email) ?? null; },
  'GET /ingredients': () => ({ ingredients: [...ingredients].sort((a, b) => a.common_name.localeCompare(b.common_name)) }),
};
const member = {
  'POST /auth/session': () => ({ active: true }),
  'POST /demo/expire': () => { session.lastSeen = Date.now() - (IDLE - 20) * 1000; },
  'POST /auth/plan': ({ plan }) => { user.role = plan; },
  'DELETE /auth/account': () => { users = users.filter((u) => u !== user); signIn(null); },
  'GET /profile': () => ({ profile: user.profile }),
  'PUT /profile': (b) => { user.profile = b; return { profile: b }; },
  'GET /recommendations': () => (user.profile ? { profile: user.profile, ...recommend(user.profile, { ingredients, nameMap: nameMap() }) } : { profile: null }),
  'POST /ingredients/check': (b) => {
    const items = checkList(b.ingredient_text);
    const names = nameMap();
    return { hasProfile: Boolean(user.profile), results: checkIngredients(items, { profile: user.profile, nameMap: names, otherProducts: user.products.map((p) => withItems(p, names)) }) };
  },
  'GET /products': () => { const names = nameMap(); return { products: user.products.map((p) => summary(withItems(p, names))) }; },
  'GET /products/:id': (b, id) => {
    const names = nameMap();
    const product = withItems(find(user.products, id, 'Product'), names);
    const otherProducts = without(user.products, id).map((p) => withItems(p, names));
    return { product: summary(product), hasProfile: Boolean(user.profile), results: checkIngredients(product.items, { profile: user.profile, nameMap: names, otherProducts }) };
  },
  'POST /products': (b) => {
    checkList(b.ingredient_text);
    const { maxProducts } = limitsFor(user);
    if (user.products.length >= maxProducts) fail(403, `Your plan can save ${maxProducts} products. Remove one${user.role === 'free' ? ' or upgrade to Premium' : ''}.`, 'limit');
    const product = { ...b, id: newId(), created_at: now() };
    user.products.push(product);
    return { id: product.id };
  },
  'PUT /products/:id': (b, id) => {
    checkList(b.ingredient_text);
    Object.assign(find(user.products, id, 'Product'), b);
    for (const s of user.steps) if (s.product_id === id) s.type = b.type;
    return { id };
  },
  'DELETE /products/:id': (b, id) => {
    user.products = without(user.products, id);
    user.steps = user.steps.filter((s) => s.product_id !== id);
    for (const r of user.reactions) if (r.product_id === id) r.product_id = null;
  },
  'POST /analyses': ({ product_ids }) => {
    const { maxCompare, detailedAnalysis } = limitsFor(user);
    if (product_ids.length > maxCompare) fail(403, `Your plan can compare ${maxCompare} products at a time.`, 'limit');
    const c = context();
    const products = user.products.filter((p) => product_ids.includes(p.id)).map((p) => withItems(p, c.nameMap));
    const result = { ...analyse(products, c), hasProfile: Boolean(user.profile), detail: detailedAnalysis ? { matrix: activeMatrix(products), plan: planRoutine(products, c) } : null };
    const report = { id: newId(), created_at: now(), result };
    user.analyses.unshift(report);
    return report;
  },
  'GET /analyses': () => ({
    total: user.analyses.length,
    items: user.analyses.slice(0, limitsFor(user).historyItems).map((a) => ({ id: a.id, created_at: a.created_at, product_names: a.result.products.map((p) => p.name), level: a.result.level, findings: a.result.findings.length })),
  }),
  'GET /analyses/:id': (b, id) => {
    const a = find(user.analyses, id, 'Report');
    return limitsFor(user).detailedAnalysis ? a : { ...a, result: { ...a.result, detail: null } };
  },
  'DELETE /analyses/:id': (b, id) => { user.analyses = without(user.analyses, id); },
  'GET /routine': () => {
    const c = context();
    const steps = user.steps.map((s) => {
      const product = user.products.find((p) => p.id === s.product_id);
      return { ...s, name: product?.name ?? s.custom_name, items: product ? withItems(product, c.nameMap).items : [] };
    });
    return { notes: checkRoutine(steps, c), steps: steps.map(({ items, ...s }) => s) };
  },
  'POST /routine/steps': (b) => {
    const product = user.products.find((p) => p.id === b.product_id);
    const step = { id: newId(), period: b.period, product_id: product?.id ?? null, custom_name: b.custom_name ?? null, type: product?.type ?? b.step_type, ...timing(b) };
    const next = user.steps.findIndex((s) => s.period === step.period && typeOrder(s.type) > typeOrder(step.type));
    user.steps.splice(next === -1 ? user.steps.length : next, 0, step);
  },
  'PATCH /routine/steps/:id': (b, id) => { Object.assign(find(user.steps, id, 'Step'), timing(b)); },
  'DELETE /routine/steps/:id': (b, id) => { user.steps = without(user.steps, id); },
  'PUT /routine/order': ({ period, ids }) => {
    user.steps = [...user.steps.filter((s) => s.period !== period), ...ids.map((id) => find(user.steps, id, 'Step'))];
  },
  'GET /routine/plan': () => { const c = context(); return planRoutine(user.products.map((p) => withItems(p, c.nameMap)), c); },
  'POST /routine/plan': () => {
    user.steps = member['GET /routine/plan']().steps.map((s) => ({ id: newId(), period: s.period, product_id: s.productId, custom_name: null, type: s.type, frequency: s.frequency, days: [] }));
  },
  'GET /reactions': () => {
    const { diaryDays, detailedAnalysis } = limitsFor(user);
    const items = user.reactions.filter((r) => !diaryDays || r.occurred_on >= daysAgo(diaryDays)).sort((a, b) => b.occurred_on.localeCompare(a.occurred_on));
    return { items, total: user.reactions.length, patterns: detailedAnalysis ? patterns() : [] };
  },
  'POST /reactions': (b) => { user.reactions.unshift({ ...b, id: newId(), product_name: user.products.find((p) => p.id === b.product_id)?.name ?? '' }); },
  'DELETE /reactions/:id': (b, id) => { user.reactions = without(user.reactions, id); },
};
const admin = {
  'GET /admin/stats': () => ({
    users: users.length, premium: users.filter((u) => u.role === 'premium').length,
    products: users.flatMap((u) => u.products).length, analyses: users.flatMap((u) => u.analyses).length,
    ingredients: ingredients.length, unchecked: ingredients.filter((x) => !x.source_checked).length,
  }),
  'GET /admin/users': () => ({ users: users.map(({ password, products, ...u }) => ({ ...u, can_manage: true, products: products.length })).sort((a, b) => a.is_demo - b.is_demo || b.created_at.localeCompare(a.created_at)) }),
  'PATCH /admin/users/:id': (b, id) => { Object.assign(find(users, id, 'User'), b); },
  'DELETE /admin/users/:id': (b, id) => { users = without(users, id); },
  'POST /admin/ingredients': (b) => saveIngredient(null, b),
  'PUT /admin/ingredients/:id': (b, id) => saveIngredient(Number(id), b),
  'DELETE /admin/ingredients/:id': (b, id) => { ingredients = without(ingredients, id); },
  'GET /admin/unknown': () => {
    const names = nameMap();
    const count = new Map();
    for (const p of users.flatMap((u) => u.products)) for (const x of withItems(p, names).items) if (!x.ingredient) count.set(x.raw, (count.get(x.raw) ?? 0) + 1);
    return { names: [...count].map(([name, products]) => ({ name, products })).sort((a, b) => b.products - a.products) };
  },
  'GET /admin/sign-ins': () => ({ items: adminLog.slice(0, 100) }),
  'GET /admin/rules': () => ({ rules }),
  'PATCH /admin/rules/:id': (b, id) => { find(rules, id, 'Rule').enabled = b.enabled; },
};

async function handle(method, path, body) {
  for (const [routes, allowed] of [[open, true], [member, user && (user.role !== 'admin' || path === '/auth/session' || path === '/demo/expire')], [admin, user?.role === 'admin']]) {
    const withId = path.replace(/\/p?\d+$/, '/:id');
    const route = routes[`${method} ${path}`] ?? routes[`${method} ${withId}`];
    if (!route) continue;
    if (!allowed) fail(user ? 403 : 401, user ? 'Your account cannot do this.' : 'Please sign in to continue.');
    return await route(body, path.split('/').at(-1)) ?? { ok: true };
  }
  return fail(404, 'Not found.');
}

export function installFakeServer() {
  if (!restore()) reset();
  window.fetch = async (url, { method = 'GET', body } = {}) => {
    const path = url.replace(/^\/api/, '');
    const expired = session && Math.min(...timeLeft()) <= 0;
    if (expired) signIn(null, 'expired');
    else if (session && !(method === 'GET' && path === '/auth/session')) session.lastSeen = Date.now();
    const answer = (status, data) => new Response(JSON.stringify(data), { status, headers: session ? { 'X-Session-Left': timeLeft().join() } : {} });
    try {
      const data = await handle(method, path, body ? JSON.parse(body) : {});
      save();
      return answer(200, data);
    } catch (e) {
      if (!e.status) console.error(e);
      return answer(e.status ?? 500, { error: e.message, code: e.code });
    }
  };
}
