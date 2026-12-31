// Saves the demo accounts to the database.
import { query, transaction } from '../db.js';
import { loadIngredients, saveProductIngredients } from '../catalog.js';
import { matchList } from '../analysis/parse.js';
import { demoData, EXTRAS, PERSONAS } from './demo-data.js';

const upsert = (email, name, role) => query(
  `INSERT INTO users (email, name, role, is_demo) VALUES ($1, $2, $3, true)
   ON CONFLICT (lower(email)) DO UPDATE SET role = $3, status = 'active', name = $2 RETURNING id`, [email, name, role]).then((r) => r[0].id);

/** Returns the demo account for a role, creating or repairing it if needed. */
export async function personaId(role) {
  const id = await upsert(PERSONAS[role].email, PERSONAS[role].name, role);
  const [{ n }] = await query('SELECT count(*)::int AS n FROM skin_profiles WHERE user_id = $1', [id]);
  if (!n && role !== 'admin') await fill(id, role);
  return id;
}

export async function resetDemo() {
  for (const [email, name, role] of EXTRAS) await upsert(email, name, role);
  for (const role of Object.keys(PERSONAS)) {
    const id = await upsert(PERSONAS[role].email, PERSONAS[role].name, role);
    await fill(id, role);
  }
}

async function fill(userId, role) {
  const { nameMap } = await loadIngredients();
  await transaction(async (db) => {
    await db.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
    for (const table of ['routine_steps', 'reactions', 'analyses', 'products', 'skin_profiles']) {
      await db.query(`DELETE FROM ${table} WHERE user_id = $1`, [userId]);   // table names come from the fixed list above
    }
    if (role === 'admin') return;

    const { profile, products, steps, reactions } = demoData(role);
    await db.query('INSERT INTO skin_profiles (user_id, skin_type, concerns, irritants) VALUES ($1, $2, $3, $4)',
      [userId, profile.skin_type, profile.concerns, profile.irritants]);
    const ids = {};
    for (const [n, [name, type, list]] of products.entries()) {
      const { rows } = await db.query(`INSERT INTO products (user_id, name, brand, type, ingredient_text, created_at)
        VALUES ($1, $2, 'Example Brand', $3, $4, now() + make_interval(secs => $5)) RETURNING id`, [userId, name, type, list, n]);
      ids[name] = rows[0].id;
      await saveProductIngredients(db, rows[0].id, matchList(list, nameMap));
    }
    for (const [n, [period, product, custom, type, frequency = 'daily']] of steps.entries()) {
      await db.query('INSERT INTO routine_steps (user_id, period, position, product_id, custom_name, step_type, frequency) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [userId, period, n, ids[product] ?? null, custom, type, frequency]);
    }
    for (const r of reactions) {
      await db.query(`INSERT INTO reactions (user_id, occurred_on, product_id, product_name, severity, symptoms, note)
        VALUES ($1, current_date - $2::int, $3, $4, $5, $6, $7)`, [userId, r.daysAgo, ids[r.product], r.product, r.severity, r.symptoms, r.note]);
    }
  });
}
