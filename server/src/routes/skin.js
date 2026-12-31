// Skin profile, recommendations, ingredient library and ingredient checker.
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db.js';
import { HttpError, parseBody, requireMember, text } from '../http.js';
import { loadIngredients, loadProducts, loadProfile } from '../catalog.js';
import { CONCERNS, SKIN_TYPES } from '../analysis/profile.js';
import { recommend } from '../analysis/recommend.js';
import { matchList, splitList } from '../analysis/parse.js';
import { checkIngredients } from '../analysis/check.js';

export const MAX_INGREDIENTS = 150;
export const ingredientText = text('Ingredient list', 6000).refine((v) => splitList(v).length > 0, 'Paste at least one ingredient.')
  .refine((v) => splitList(v).length <= MAX_INGREDIENTS, `A list can have at most ${MAX_INGREDIENTS} ingredients.`)
  .refine((v) => splitList(v).every((n) => n.length <= 150), 'Separate the ingredients with commas or new lines.');

const profileSchema = z.object({
  skin_type: z.enum(SKIN_TYPES, { error: 'Choose your skin type.' }),
  concerns: z.array(z.enum(CONCERNS)).max(CONCERNS.length).transform((c) => [...new Set(c)]),
  irritants: z.array(text('Irritant', 80)).max(20, 'You can list up to 20 irritants.').transform((c) => [...new Set(c)]),
});

export const skinRoutes = Router();

skinRoutes.get('/profile', requireMember, async (req, res) => res.json({ profile: await loadProfile(req.user.id) }));

skinRoutes.put('/profile', requireMember, async (req, res) => {
  const p = parseBody(profileSchema, req);
  await query(
    `INSERT INTO skin_profiles (user_id, skin_type, concerns, irritants) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET skin_type = $2, concerns = $3, irritants = $4, updated_at = now()`,
    [req.user.id, p.skin_type, p.concerns, p.irritants]);
  res.json({ profile: await loadProfile(req.user.id) });
});

skinRoutes.get('/recommendations', requireMember, async (req, res) => {
  const profile = await loadProfile(req.user.id);
  if (!profile) return res.json({ profile: null });
  res.json({ profile, ...recommend(profile, await loadIngredients()) });
});

// Public: guests can read general ingredient information.
skinRoutes.get('/ingredients', async (req, res) => {
  const { ingredients } = await loadIngredients();
  res.json({ ingredients });
});

skinRoutes.post('/ingredients/check', requireMember, async (req, res) => {
  const body = parseBody(z.object({ ingredient_text: ingredientText }), req);
  const { nameMap, byId } = await loadIngredients();
  const items = matchList(body.ingredient_text, nameMap);
  if (items.length === 1 && !items[0].ingredient) {
    throw new HttpError(400, 'This looks like a product name. Paste the full ingredient list from the label instead.');
  }
  const [profile, otherProducts] = await Promise.all([loadProfile(req.user.id), loadProducts(req.user.id, byId)]);
  res.json({ hasProfile: Boolean(profile), results: checkIngredients(items, { profile, nameMap, otherProducts }) });
});
