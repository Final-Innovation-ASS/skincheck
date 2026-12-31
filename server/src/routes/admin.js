import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { one, query, transaction } from '../db.js';
import { HttpError, idParam, intParam, parseBody, requireAdmin, text } from '../http.js';
import { CONCERNS } from '../analysis/profile.js';
import { closeSessions, deleteExpiredSessions } from '../auth/session.js';
import { rematchProducts, saveNames } from '../catalog.js';

export const adminRoutes = Router();
adminRoutes.use(requireAdmin);

// Anyone can become the demo admin with the role switcher. On a public website it sees that other accounts
// exist, but with a hidden email, and it cannot change them (see demoAdminLimited in config.js).
const scope = (req) => req.user.is_demo && config.demoAdminLimited;   // $1: true = limited

// Every user's safety results depend on the ingredients and rules, so visitors must not change them.
const notShared = (req, res, next) => next(req.method !== 'GET' && scope(req)
  ? new HttpError(403, 'The shared demo admin can only look at this. Sign in with your own admin account to change it.') : undefined);
adminRoutes.use(['/ingredients', '/rules'], notShared);

adminRoutes.get('/stats', async (req, res) => {
  res.json(await one(`SELECT
    (SELECT count(*)::int FROM users) AS users,
    (SELECT count(*)::int FROM users WHERE role = 'premium') AS premium,
    (SELECT count(*)::int FROM products) AS products,
    (SELECT count(*)::int FROM analyses) AS analyses,
    (SELECT count(*)::int FROM ingredients) AS ingredients,
    (SELECT count(*)::int FROM ingredients WHERE NOT source_checked) AS unchecked`));
});

// ---- User accounts ----
adminRoutes.get('/users', async (req, res) => {
  res.json({ users: await query(`SELECT u.id, u.name, u.role,
      CASE WHEN u.is_demo OR NOT $1 THEN u.email ELSE regexp_replace(u.email, '^(.).*@', '\\1•••@') END AS email,
      (u.is_demo OR NOT $1) AS can_manage, u.status, u.is_demo, u.created_at, u.last_login_at,
      u.google_sub IS NOT NULL AS has_google, count(p.id)::int AS products
    FROM users u LEFT JOIN products p ON p.user_id = u.id
    GROUP BY u.id ORDER BY u.is_demo, u.created_at DESC, u.name`, [scope(req)]) });
});

function notSelf(req, id) {
  if (id === req.user.id) throw new HttpError(400, 'You cannot change your own admin account here.');
}

adminRoutes.patch('/users/:id', async (req, res) => {
  const id = idParam(req);
  notSelf(req, id);
  const b = parseBody(z.object({ role: z.enum(['free', 'premium', 'admin']).optional(), status: z.enum(['active', 'suspended']).optional() }), req);
  const before = await one('SELECT role FROM users WHERE id = $1', [id]);
  const row = await one(`UPDATE users SET role = coalesce($3, role), status = coalesce($4, status)
    WHERE id = $2 AND (is_demo OR NOT $1) RETURNING role, status`, [scope(req), id, b.role ?? null, b.status ?? null]);
  if (!row) throw new HttpError(404, 'User not found.');
  if (row.status === 'suspended') await closeSessions('user_id = $2', [id], 'suspended');
  // Becoming an admin, or no longer being one, needs a fresh sign-in.
  else if (row.role !== before.role && [row.role, before.role].includes('admin')) await closeSessions('user_id = $2', [id], 'role_changed');
  res.json({ ok: true });
});

adminRoutes.delete('/users/:id', async (req, res) => {
  const id = idParam(req);
  notSelf(req, id);
  if (!await one('SELECT 1 FROM users WHERE id = $2 AND (is_demo OR NOT $1)', [scope(req), id])) throw new HttpError(404, 'User not found.');
  await closeSessions('user_id = $2', [id], 'deleted');
  await query('DELETE FROM users WHERE id = $1', [id]);
  res.json({ ok: true });
});

// ---- Admin sign-in history ----
adminRoutes.get('/sign-ins', async (req, res) => {
  await deleteExpiredSessions();   // so a closed browser shows as expired, not as still signed in
  res.json({ items: await query(`SELECT id::int, name, email, is_demo, signed_in_at, ended_at, end_reason
    FROM admin_sign_ins WHERE is_demo OR NOT $1 ORDER BY signed_in_at DESC, id DESC LIMIT 100`, [scope(req)]) });
});

// ---- Ingredient database ----
const names = (label, max = 20) => z.array(text(label, 100)).max(max);
const ingredientSchema = z.object({
  inci_name: text('INCI name', 100),
  common_name: text('Common name', 100),
  aliases: names('Other name').default([]),
  functions: names('Function', 6).min(1, 'Add at least one function.'),
  description: text('Description', 500),
  active_group: z.string().trim().toLowerCase().max(40).regex(/^[a-z_]*$/, 'Active group can only use letters and underscores.').nullish().transform((v) => v || null),
  concerns: z.array(z.enum(CONCERNS)).default([]),
  caution_for: z.array(z.enum(CONCERNS)).default([]),
  precautions: z.string().trim().max(500).default(''),
  source_name: text('Source name', 150),
  source_url: z.string().trim().max(500).pipe(z.url({ protocol: /^https?$/, error: 'Enter a full source link that starts with https://' })),
  source_checked: z.boolean().default(false),
});
const COLUMNS = ['inci_name', 'common_name', 'functions', 'description', 'active_group', 'concerns', 'caution_for', 'precautions', 'source_name', 'source_url', 'source_checked'];

async function saveIngredient(id, b) {
  const values = COLUMNS.map((c) => b[c]);
  try {
    await transaction(async (db) => {
      const { rows } = id
        ? await db.query(`UPDATE ingredients SET ${COLUMNS.map((c, n) => `${c} = $${n + 1}`).join(', ')}, updated_at = now() WHERE id = $${COLUMNS.length + 1} RETURNING id`, [...values, id])
        : await db.query(`INSERT INTO ingredients (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map((_, n) => `$${n + 1}`).join(', ')}) RETURNING id`, values);
      if (!rows.length) throw new HttpError(404, 'Ingredient not found.');
      await saveNames(db, rows[0].id, [b.inci_name, b.common_name, ...b.aliases]);
    });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'One of these names already belongs to another ingredient.');
    throw err;
  }
  await rematchProducts();
}

adminRoutes.post('/ingredients', async (req, res) => {
  await saveIngredient(null, parseBody(ingredientSchema, req));
  res.status(201).json({ ok: true });
});
adminRoutes.put('/ingredients/:id', async (req, res) => {
  await saveIngredient(intParam(req), parseBody(ingredientSchema, req));
  res.json({ ok: true });
});
adminRoutes.delete('/ingredients/:id', async (req, res) => {
  const row = await one('DELETE FROM ingredients WHERE id = $1 RETURNING id', [intParam(req)]);
  if (!row) throw new HttpError(404, 'Ingredient not found.');
  res.json({ ok: true });
});

// Names people typed that we do not know yet. Tells the admin what to add next.
adminRoutes.get('/unknown', async (req, res) => {
  res.json({ names: await query(`SELECT min(pi.raw_name) AS name, count(*)::int AS products
    FROM product_ingredients pi JOIN products p ON p.id = pi.product_id JOIN users u ON u.id = p.user_id
    WHERE pi.ingredient_id IS NULL AND (u.is_demo OR NOT $1)
    GROUP BY lower(pi.raw_name) ORDER BY 2 DESC, 1 LIMIT 100`, [scope(req)]) });
});

// ---- Compatibility rules ----
adminRoutes.get('/rules', async (req, res) => res.json({ rules: await query('SELECT * FROM compatibility_rules ORDER BY id') }));
adminRoutes.patch('/rules/:id', async (req, res) => {
  const { enabled } = parseBody(z.object({ enabled: z.boolean() }), req);
  const row = await one('UPDATE compatibility_rules SET enabled = $2 WHERE id = $1 RETURNING id', [intParam(req), enabled]);
  if (!row) throw new HttpError(404, 'Rule not found.');
  res.json({ ok: true });
});
