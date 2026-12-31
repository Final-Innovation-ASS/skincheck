// Every setting comes from environment variables, so no secret is ever written in the code.
import { fileURLToPath } from 'node:url';

try {
  process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
} catch {
  // No .env file: on AWS or in Docker the variables are already set.
}

const env = process.env;
const list = (value) => (value ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

export const config = {
  port: Number(env.PORT || 3000),
  publicUrl: (env.PUBLIC_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  databaseUrl: env.DATABASE_URL,
  databaseSsl: env.DATABASE_SSL === 'true',
  googleClientId: env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: env.GOOGLE_CLIENT_SECRET || '',
  adminEmails: list(env.ADMIN_EMAILS),
  demoMode: env.DEMO_MODE === 'true',
  // Session expiration: signed out after this long without activity, and always after the maximum.
  sessionIdleSeconds: Math.round(Number(env.SESSION_IDLE_MINUTES || 30) * 60),
  sessionMaxSeconds: Math.round(Number(env.SESSION_MAX_HOURS || 24) * 3600),
  trustProxy: Number(env.TRUST_PROXY || 0),
};

config.isHttps = config.publicUrl.startsWith('https://');
// Anyone can open the demo admin page. On your own computer it can manage every account;
// on a public website it can only manage the demo accounts, and email addresses are partly hidden.
config.demoAdminLimited = env.NODE_ENV === 'production' || !['localhost', '127.0.0.1'].includes(new URL(config.publicUrl).hostname);
config.googleEnabled = Boolean(config.googleClientId && config.googleClientSecret);

if (!(config.sessionIdleSeconds > 0 && config.sessionMaxSeconds > 0)) {
  console.error('SESSION_IDLE_MINUTES and SESSION_MAX_HOURS must be numbers above 0.');
  process.exit(1);
}
if (!config.databaseUrl) {
  console.error('DATABASE_URL is missing. Copy .env.example to .env and fill it in.');
  process.exit(1);
}
