import { config } from './config.js';
import { pool } from './db.js';
import { createApp } from './app.js';
import { setup } from './setup.js';
import { deleteExpiredSessions } from './auth/session.js';

await setup();
await deleteExpiredSessions();
setInterval(() => deleteExpiredSessions().catch((e) => console.error(e.message)), 3_600_000).unref();

const server = createApp().listen(config.port, () => {
  console.log(`SkinCheck server on port ${config.port}. Open ${config.publicUrl}`);
  if (!config.googleEnabled) console.log('Google sign-in is off: GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not set.');
  if (config.demoMode) console.log('Demo mode is on: anyone can switch roles.');
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => pool.end().then(() => process.exit(0))));
}
