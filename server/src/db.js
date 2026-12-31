import pg from 'pg';
import { config } from './config.js';

// Return DATE columns as "2026-01-31" text, so time zones cannot shift the day.
pg.types.setTypeParser(1082, (value) => value);

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseSsl ? { rejectUnauthorized: true } : undefined,
  max: 10,
});
pool.on('error', (err) => console.error('Idle database connection failed:', err.message));

// Values always go in `params` ($1, $2, ...), never inside the SQL text. This stops SQL injection.
export const query = (sql, params) => pool.query(sql, params).then((r) => r.rows);
export const one = (sql, params) => query(sql, params).then((rows) => rows[0] ?? null);

export async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
