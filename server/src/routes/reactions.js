// Skin diary: irritation the user reports.
import { Router } from 'express';
import { z } from 'zod';
import { one, query } from '../db.js';
import { HttpError, idParam, parseBody, requireMember } from '../http.js';
import { limitsFor } from '../plans.js';

const SYMPTOMS = ['redness', 'dryness', 'stinging', 'itching', 'peeling', 'breakout'];
const schema = z.object({
  occurred_on: z.iso.date('Choose a date.').refine((d) => d >= '2000-01-01' && new Date(d) <= new Date(Date.now() + 86_400_000), 'The date cannot be in the future.'),
  product_id: z.uuid().nullish(),
  severity: z.enum(['mild', 'moderate', 'severe'], { error: 'Choose how strong it was.' }),
  symptoms: z.array(z.enum(SYMPTOMS)).min(1, 'Choose at least one symptom.').transform((s) => [...new Set(s)]),
  note: z.string().trim().max(500, 'Notes can be at most 500 characters.').default(''),
});

export const reactionRoutes = Router();
reactionRoutes.use(requireMember);

reactionRoutes.get('/', async (req, res) => {
  const { diaryDays, detailedAnalysis } = limitsFor(req.user);
  const [items, { total }, patterns] = await Promise.all([
    query(`SELECT id, occurred_on, product_id, product_name, severity, symptoms, note FROM reactions
           WHERE user_id = $1 AND ($2::int IS NULL OR occurred_on >= current_date - $2::int)
           ORDER BY occurred_on DESC, created_at DESC`, [req.user.id, diaryDays]),
    one('SELECT count(*)::int AS total FROM reactions WHERE user_id = $1', [req.user.id]),
    // Premium: actives that appear in more than one product the user linked to a reaction.
    detailedAnalysis ? query(`SELECT i.common_name AS name, count(DISTINCT r.product_id)::int AS products
           FROM reactions r JOIN product_ingredients pi ON pi.product_id = r.product_id
           JOIN ingredients i ON i.id = pi.ingredient_id
           WHERE r.user_id = $1 AND i.active_group IS NOT NULL
           GROUP BY i.id HAVING count(DISTINCT r.product_id) > 1 ORDER BY 2 DESC, 1 LIMIT 5`, [req.user.id]) : [],
  ]);
  res.json({ items, total, patterns });
});

reactionRoutes.post('/', async (req, res) => {
  const b = parseBody(schema, req);
  let product = null;
  if (b.product_id) {
    product = await one('SELECT id, name FROM products WHERE id = $1 AND user_id = $2', [b.product_id, req.user.id]);
    if (!product) throw new HttpError(404, 'Product not found.');
  }
  await query('INSERT INTO reactions (user_id, occurred_on, product_id, product_name, severity, symptoms, note) VALUES ($1, $2, $3, $4, $5, $6, $7)',
    [req.user.id, b.occurred_on, product?.id ?? null, product?.name ?? '', b.severity, b.symptoms, b.note]);
  res.status(201).json({ ok: true });
});

reactionRoutes.delete('/:id', async (req, res) => {
  await query('DELETE FROM reactions WHERE id = $1 AND user_id = $2', [idParam(req), req.user.id]);
  res.json({ ok: true });
});
