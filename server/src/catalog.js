// Reads the ingredient database and rules, and loads a user's data in the shape the analysis code needs.
import { one, query } from './db.js';
import { matchName, normalise } from './analysis/parse.js';

export async function loadIngredients() {
  const [ingredients, names] = await Promise.all([
    query('SELECT * FROM ingredients ORDER BY common_name'),
    query('SELECT name_key, name, ingredient_id FROM ingredient_names ORDER BY name'),
  ]);
  const byId = new Map(ingredients.map((x) => [x.id, { ...x, aliases: [] }]));
  const nameMap = new Map();
  for (const n of names) {
    const ingredient = byId.get(n.ingredient_id);
    nameMap.set(n.name_key, ingredient);
    if (![ingredient.inci_name, ingredient.common_name].includes(n.name)) ingredient.aliases.push(n.name);
  }
  return { ingredients: [...byId.values()], byId, nameMap };
}

export const loadRules = () => query('SELECT * FROM compatibility_rules WHERE enabled ORDER BY id');
export const loadProfile = (userId) => one('SELECT skin_type, concerns, irritants, updated_at FROM skin_profiles WHERE user_id = $1', [userId]);

export async function loadProducts(userId, byId) {
  const [products, rows] = await Promise.all([
    query('SELECT id, name, brand, type, ingredient_text, created_at FROM products WHERE user_id = $1 ORDER BY created_at, name', [userId]),
    query(`SELECT pi.product_id, pi.raw_name, pi.ingredient_id FROM product_ingredients pi
           JOIN products p ON p.id = pi.product_id WHERE p.user_id = $1 ORDER BY pi.position`, [userId]),
  ]);
  const map = new Map(products.map((p) => [p.id, { ...p, items: [] }]));
  for (const r of rows) map.get(r.product_id)?.items.push({ raw: r.raw_name, ingredient: byId.get(r.ingredient_id) ?? null });
  return [...map.values()];
}

export async function saveProductIngredients(db, productId, items) {
  await db.query('DELETE FROM product_ingredients WHERE product_id = $1', [productId]);
  await db.query(
    `INSERT INTO product_ingredients (product_id, position, raw_name, ingredient_id)
     SELECT $1, * FROM unnest($2::int[], $3::text[], $4::int[])`,
    [productId, items.map((_, n) => n), items.map((x) => x.raw), items.map((x) => x.ingredient?.id ?? null)]);
}

/** Saves an ingredient's INCI name, common name and other names so all of them are recognised. */
export async function saveNames(db, ingredientId, names) {
  const byKey = new Map(names.map((n) => [normalise(n), n.trim()]).filter(([key]) => key));
  await db.query('DELETE FROM ingredient_names WHERE ingredient_id = $1', [ingredientId]);
  await db.query('INSERT INTO ingredient_names (name_key, name, ingredient_id) SELECT *, $3::int FROM unnest($1::text[], $2::text[])',
    [[...byKey.keys()], [...byKey.values()], ingredientId]);
}

/** After an admin changes the database, match every saved product again. */
export async function rematchProducts() {
  const { nameMap } = await loadIngredients();
  const names = (await query('SELECT DISTINCT raw_name FROM product_ingredients')).map((r) => r.raw_name);
  await query(
    `UPDATE product_ingredients pi SET ingredient_id = m.id
     FROM unnest($1::text[], $2::int[]) AS m(raw_name, id)
     WHERE pi.raw_name = m.raw_name AND pi.ingredient_id IS DISTINCT FROM m.id`,
    [names, names.map((n) => matchName(n, nameMap)?.id ?? null)]);
}
