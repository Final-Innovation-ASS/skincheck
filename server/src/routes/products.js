import { Router } from 'express';
import { z } from 'zod';
import { one, query, transaction } from '../db.js';
import { HttpError, idParam, parseBody, requireMember, text } from '../http.js';
import { limitsFor } from '../plans.js';
import { loadIngredients, loadProducts, loadProfile, saveProductIngredients } from '../catalog.js';
import { matchList } from '../analysis/parse.js';
import { checkIngredients } from '../analysis/check.js';
import { PRODUCT_TYPES } from '../analysis/routine.js';
import { ingredientText } from './skin.js';

const schema = z.object({
  name: text('Product name', 100),
  brand: z.string().trim().max(100, 'Brand can be at most 100 characters.').default(''),
  type: z.enum(PRODUCT_TYPES, { error: 'Choose a product type.' }),
  ingredient_text: ingredientText,
});

export const productRoutes = Router();
productRoutes.use(requireMember);

const summary = ({ items, ...p }) => ({
  ...p,
  known: items.filter((x) => x.ingredient).length,
  total: items.length,
  actives: [...new Set(items.filter((x) => x.ingredient?.active_group).map((x) => x.ingredient.common_name))],
});

productRoutes.get('/', async (req, res) => {
  const { byId } = await loadIngredients();
  res.json({ products: (await loadProducts(req.user.id, byId)).map(summary) });
});

productRoutes.get('/:id', async (req, res) => {
  const id = idParam(req);
  const { byId, nameMap } = await loadIngredients();
  const [products, profile] = await Promise.all([loadProducts(req.user.id, byId), loadProfile(req.user.id)]);
  const product = products.find((p) => p.id === id);
  if (!product) throw new HttpError(404, 'Product not found.');
  const results = checkIngredients(product.items, { profile, nameMap, otherProducts: products.filter((p) => p !== product) });
  res.json({ product: summary(product), results, hasProfile: Boolean(profile) });
});

async function matched(body) {
  const { nameMap } = await loadIngredients();
  const items = matchList(body.ingredient_text, nameMap);
  if (items.length === 1 && !items[0].ingredient) {
    throw new HttpError(400, 'This looks like a product name. Paste the full ingredient list from the label instead.');
  }
  return items;
}

productRoutes.post('/', async (req, res) => {
  const body = parseBody(schema, req);
  const items = await matched(body);
  const { maxProducts } = limitsFor(req.user);
  const id = await transaction(async (db) => {
    // Lock the user's row so two quick clicks cannot pass the limit together.
    await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [req.user.id]);
    const { rows } = await db.query('SELECT count(*)::int AS n FROM products WHERE user_id = $1', [req.user.id]);
    if (rows[0].n >= maxProducts) {
      throw new HttpError(403, `Your plan can save ${maxProducts} products. Remove one${req.user.role === 'free' ? ' or upgrade to Premium' : ''}.`, 'limit');
    }
    const created = await db.query('INSERT INTO products (user_id, name, brand, type, ingredient_text) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [req.user.id, body.name, body.brand, body.type, body.ingredient_text]);
    await saveProductIngredients(db, created.rows[0].id, items);
    return created.rows[0].id;
  });
  res.status(201).json({ id });
});

productRoutes.put('/:id', async (req, res) => {
  const id = idParam(req);
  const body = parseBody(schema, req);
  const items = await matched(body);
  await transaction(async (db) => {
    const { rowCount } = await db.query('UPDATE products SET name = $3, brand = $4, type = $5, ingredient_text = $6 WHERE id = $1 AND user_id = $2',
      [id, req.user.id, body.name, body.brand, body.type, body.ingredient_text]);
    if (!rowCount) throw new HttpError(404, 'Product not found.');
    await db.query('UPDATE routine_steps SET step_type = $2 WHERE product_id = $1', [id, body.type]);
    await saveProductIngredients(db, id, items);
  });
  res.json({ id });
});

productRoutes.delete('/:id', async (req, res) => {
  const gone = await one('DELETE FROM products WHERE id = $1 AND user_id = $2 RETURNING id', [idParam(req), req.user.id]);
  if (!gone) throw new HttpError(404, 'Product not found.');
  res.json({ ok: true });
});
