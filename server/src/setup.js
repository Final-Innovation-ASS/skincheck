// Creates the tables and starter data. Runs every time the server starts, and never overwrites existing data.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { pool, query, transaction } from './db.js';
import { closeSessions } from './auth/session.js';
import { saveNames } from './catalog.js';
import { ingredients } from './seed/ingredients.js';
import { rules } from './seed/rules.js';
import { resetDemo } from './seed/demo.js';

export async function setup() {
  await pool.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));

  const [{ n }] = await query('SELECT count(*)::int AS n FROM ingredients');
  if (n === 0) {
    await transaction(async (db) => {
      for (const x of ingredients) {
        const { rows } = await db.query(
          `INSERT INTO ingredients (inci_name, common_name, functions, description, active_group, concerns, caution_for, precautions, source_name, source_url)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
          [x.inci_name, x.common_name, x.functions, x.description, x.active_group, x.concerns, x.caution_for, x.precautions, ...x.source]);
        await saveNames(db, rows[0].id, [x.inci_name, x.common_name, ...x.aliases]);
      }
      for (const r of rules) {
        await db.query(`INSERT INTO compatibility_rules (group_a, group_b, level, title, explanation, suggestions, source_name, source_url)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`, [r.group_a, r.group_b, r.level, r.title, r.explanation, r.suggestions, ...r.source]);
      }
    });
  }
  if (config.demoMode) {
    const [demo] = await query('SELECT count(*)::int AS n FROM users WHERE is_demo');
    if (demo.n === 0) await resetDemo();
  } else {
    // Demo mode is off: sign everyone out of the shared demo accounts.
    await closeSessions('user_id IN (SELECT id FROM users WHERE is_demo)', [], 'signed_out');
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await setup();
  console.log('Database is ready.');
  await pool.end();
}
