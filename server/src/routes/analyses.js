// Compatibility checker and its history.
import { Router } from 'express';
import { z } from 'zod';
import { one, query } from '../db.js';
import { HttpError, idParam, parseBody, requireMember } from '../http.js';
import { limitsFor } from '../plans.js';
import { loadIngredients, loadProducts, loadProfile, loadRules } from '../catalog.js';
import { activeMatrix, analyse } from '../analysis/compatibility.js';
import { planRoutine } from '../analysis/routine.js';

export const analysisRoutes = Router();
analysisRoutes.use(requireMember);

analysisRoutes.post('/', async (req, res) => {
  const { product_ids } = parseBody(z.object({ product_ids: z.array(z.uuid(), { error: 'Choose at least 2 products.' }) }), req);
  const ids = new Set(product_ids);
  const limits = limitsFor(req.user);
  if (ids.size < 2) throw new HttpError(400, 'Choose at least 2 products.');
  if (ids.size > limits.maxCompare) throw new HttpError(403, `Your plan can compare ${limits.maxCompare} products at a time.`, 'limit');

  const [{ byId, nameMap }, rules, profile] = await Promise.all([loadIngredients(), loadRules(), loadProfile(req.user.id)]);
  const products = (await loadProducts(req.user.id, byId)).filter((p) => ids.has(p.id));
  if (products.length !== ids.size) throw new HttpError(404, 'One of these products no longer exists. Refresh the page.');

  const result = {
    ...analyse(products, { rules, profile, nameMap }),
    hasProfile: Boolean(profile),
    detail: limits.detailedAnalysis ? { matrix: activeMatrix(products), plan: planRoutine(products, { profile, nameMap }) } : null,
  };
  const saved = await one('INSERT INTO analyses (user_id, product_names, result) VALUES ($1, $2, $3) RETURNING id, created_at',
    [req.user.id, products.map((p) => p.name), result]);
  res.status(201).json({ ...saved, result });
});

analysisRoutes.get('/', async (req, res) => {
  const { historyItems } = limitsFor(req.user);
  const [items, { total }] = await Promise.all([
    query(`SELECT id, product_names, result->>'level' AS level, jsonb_array_length(result->'findings') AS findings, created_at
           FROM analyses WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`, [req.user.id, historyItems]),
    one('SELECT count(*)::int AS total FROM analyses WHERE user_id = $1', [req.user.id]),
  ]);
  res.json({ items, total });
});

analysisRoutes.get('/:id', async (req, res) => {
  // The plan limit applies here too, so an old report cannot be opened by its link.
  const row = await one(
    `SELECT * FROM (SELECT id, result, created_at FROM analyses WHERE user_id = $2 ORDER BY created_at DESC LIMIT $3) recent WHERE id = $1`,
    [idParam(req), req.user.id, limitsFor(req.user).historyItems]);
  if (!row) throw new HttpError(404, 'Report not found.');
  if (!limitsFor(req.user).detailedAnalysis) row.result.detail = null;
  res.json(row);
});

analysisRoutes.delete('/:id', async (req, res) => {
  await query('DELETE FROM analyses WHERE id = $1 AND user_id = $2', [idParam(req), req.user.id]);
  res.json({ ok: true });
});
