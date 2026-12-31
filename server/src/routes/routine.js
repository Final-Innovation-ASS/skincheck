import { Router } from 'express';
import { z } from 'zod';
import { one, query, transaction } from '../db.js';
import { HttpError, idParam, parseBody, requireMember, text } from '../http.js';
import { limitsFor } from '../plans.js';
import { loadIngredients, loadProducts, loadProfile, loadRules } from '../catalog.js';
import { checkRoutine, planRoutine, PRODUCT_TYPES, typeOrder } from '../analysis/routine.js';

const MAX_STEPS = 12;
const period = z.enum(['morning', 'evening']);
const timing = {
  frequency: z.enum(['daily', 'alternate_a', 'alternate_b', 'few', 'days']).default('daily'),
  days: z.array(z.int().min(0).max(6)).max(7).default([]).transform((d) => [...new Set(d)].sort()),
};
const createSchema = z.object({
  period, ...timing,
  product_id: z.uuid().nullish(),
  custom_name: text('Step name', 100).nullish(),
  step_type: z.enum(PRODUCT_TYPES).default('other'),
}).refine((s) => s.product_id || s.custom_name, 'Choose a product or type a step name.');

export const routineRoutes = Router();
routineRoutes.use(requireMember);

function checkTiming(user, body) {
  if (body.frequency !== 'days') return { ...body, days: [] };
  if (!limitsFor(user).weeklyPlanner) throw new HttpError(403, 'Choosing exact weekdays is a Premium feature.', 'limit');
  if (!body.days.length) throw new HttpError(400, 'Choose at least one day.');
  return body;
}

async function loadSteps(userId, products) {
  const rows = await query(`SELECT id, period, product_id, custom_name, step_type AS type, frequency, days
    FROM routine_steps WHERE user_id = $1 ORDER BY period DESC, position`, [userId]);
  const byId = new Map(products.map((p) => [p.id, p]));
  return rows.map((s) => ({ ...s, name: byId.get(s.product_id)?.name ?? s.custom_name, items: byId.get(s.product_id)?.items ?? [] }));
}

routineRoutes.get('/', async (req, res) => {
  const [{ byId, nameMap }, rules, profile] = await Promise.all([loadIngredients(), loadRules(), loadProfile(req.user.id)]);
  const steps = await loadSteps(req.user.id, await loadProducts(req.user.id, byId));
  res.json({ notes: checkRoutine(steps, { rules, profile, nameMap }), steps: steps.map(({ items, ...s }) => s) });
});

routineRoutes.post('/steps', async (req, res) => {
  const body = checkTiming(req.user, parseBody(createSchema, req));
  await transaction(async (db) => {
    await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [req.user.id]);
    let type = body.step_type;
    if (body.product_id) {
      const product = (await db.query('SELECT type FROM products WHERE id = $1 AND user_id = $2', [body.product_id, req.user.id])).rows[0];
      if (!product) throw new HttpError(404, 'Product not found.');
      type = product.type;
    }
    const steps = (await db.query('SELECT id, step_type FROM routine_steps WHERE user_id = $1 AND period = $2 ORDER BY position', [req.user.id, body.period])).rows;
    if (steps.length >= MAX_STEPS) throw new HttpError(400, `A routine can have at most ${MAX_STEPS} steps.`);
    // Put the new step where it usually goes: cleanser first, sunscreen last.
    const next = steps.findIndex((s) => typeOrder(s.step_type) > typeOrder(type));
    const at = next === -1 ? steps.length : next;
    await db.query('UPDATE routine_steps SET position = position + 1 WHERE id = ANY($1)', [steps.slice(at).map((s) => s.id)]);
    await db.query(`INSERT INTO routine_steps (user_id, period, position, product_id, custom_name, step_type, frequency, days)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [req.user.id, body.period, at, body.product_id ?? null, body.product_id ? null : body.custom_name, type, body.frequency, body.days]);
    await renumber(db, req.user.id, body.period);
  });
  res.status(201).json({ ok: true });
});

// Keep positions 0, 1, 2, ... with no gaps.
const renumber = (db, userId, which) => db.query(
  `UPDATE routine_steps r SET position = n.rank FROM
     (SELECT id, row_number() OVER (ORDER BY position) - 1 AS rank FROM routine_steps WHERE user_id = $1 AND period = $2) n
   WHERE r.id = n.id`, [userId, which]);

routineRoutes.patch('/steps/:id', async (req, res) => {
  const body = checkTiming(req.user, parseBody(z.object(timing), req));
  const row = await one('UPDATE routine_steps SET frequency = $3, days = $4 WHERE id = $1 AND user_id = $2 RETURNING id',
    [idParam(req), req.user.id, body.frequency, body.days]);
  if (!row) throw new HttpError(404, 'Step not found.');
  res.json({ ok: true });
});

routineRoutes.delete('/steps/:id', async (req, res) => {
  const row = await one('DELETE FROM routine_steps WHERE id = $1 AND user_id = $2 RETURNING period', [idParam(req), req.user.id]);
  if (!row) throw new HttpError(404, 'Step not found.');
  res.json({ ok: true });
});

routineRoutes.put('/order', async (req, res) => {
  const body = parseBody(z.object({ period, ids: z.array(z.uuid()).max(50) }), req);
  await transaction(async (db) => {
    await db.query(`UPDATE routine_steps r SET position = o.position - 1
      FROM unnest($3::uuid[]) WITH ORDINALITY AS o(id, position)
      WHERE r.id = o.id AND r.user_id = $1 AND r.period = $2`, [req.user.id, body.period, body.ids]);
    await renumber(db, req.user.id, body.period);
  });
  res.json({ ok: true });
});

// Premium: replace the routine with a suggested plan made from saved products.
async function suggested(req) {
  if (!limitsFor(req.user).weeklyPlanner) throw new HttpError(403, 'The routine builder is a Premium feature.', 'limit');
  const [{ byId, nameMap }, profile] = await Promise.all([loadIngredients(), loadProfile(req.user.id)]);
  return planRoutine(await loadProducts(req.user.id, byId), { profile, nameMap });
}

routineRoutes.get('/plan', async (req, res) => res.json(await suggested(req)));

routineRoutes.post('/plan', async (req, res) => {
  const { steps } = await suggested(req);
  if (!steps.length) throw new HttpError(400, 'Add products first, so there is something to plan with.');
  await transaction(async (db) => {
    await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [req.user.id]);
    await db.query('DELETE FROM routine_steps WHERE user_id = $1', [req.user.id]);
    for (const [n, s] of steps.entries()) {
      await db.query('INSERT INTO routine_steps (user_id, period, position, product_id, step_type, frequency) VALUES ($1, $2, $3, $4, $5, $6)',
        [req.user.id, s.period, n, s.productId, s.type, s.frequency]);
    }
    await renumber(db, req.user.id, 'morning');
    await renumber(db, req.user.id, 'evening');
  });
  res.json({ ok: true });
});
