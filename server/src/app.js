import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { Router } from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { config } from './config.js';
import { pool } from './db.js';
import { HttpError, parseBody, requireUser } from './http.js';
import { endSession, expireSoon, loadUser, startSession } from './auth/session.js';
import { createGoogleClient } from './auth/google.js';
import { personaId, resetDemo } from './seed/demo.js';
import { authRoutes } from './routes/auth.js';
import { skinRoutes } from './routes/skin.js';
import { productRoutes } from './routes/products.js';
import { analysisRoutes } from './routes/analyses.js';
import { routineRoutes } from './routes/routine.js';
import { reactionRoutes } from './routes/reactions.js';
import { adminRoutes } from './routes/admin.js';

const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createApp({ googleClient = config.googleEnabled ? createGoogleClient() : null } = {}) {
  const app = express();
  app.set('trust proxy', config.trustProxy);

  // Security headers. The two HTTPS-only headers must stay off on plain HTTP,
  // or browsers refuse to load the CSS and JavaScript.
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https://*.googleusercontent.com'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'", 'data:'],
        upgradeInsecureRequests: config.isHttps ? [] : null,
      },
    },
    strictTransportSecurity: config.isHttps,
    crossOriginOpenerPolicy: config.isHttps,
    originAgentCluster: config.isHttps,
  }));

  const api = Router();
  // Counted per internet address. A whole classroom on one Wi-Fi shares an address, so this is generous;
  // password guessing has its own, much lower limit in routes/auth.js.
  api.use(rateLimit({ windowMs: 60_000, limit: 2000, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests. Please slow down.' } }));
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    // CSRF protection: other websites cannot add this header to a request.
    if (!['GET', 'HEAD'].includes(req.method) && req.get('X-Requested-With') !== 'SkinCheck') {
      return next(new HttpError(403, 'Request blocked. Please refresh the page.'));
    }
    next();
  });
  api.use(express.json({ limit: '50kb' }));

  api.get('/health', async (req, res) => {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  });
  api.use(loadUser);
  api.use('/auth', authRoutes({ googleClient }));

  if (config.demoMode) {
    api.post('/demo/switch', async (req, res) => {
      const { role } = parseBody(z.object({ role: z.enum(['guest', 'free', 'premium', 'admin']) }), req);
      if (role === 'guest') await endSession(req, res);
      else await startSession(req, res, await personaId(role));
      res.json({ ok: true });
    });
    api.post('/demo/expire', requireUser, async (req, res) => {
      await expireSoon(req, res, 20);
      res.json({ ok: true });
    });
    api.post('/demo/reset', async (req, res) => {
      await resetDemo();
      res.json({ ok: true });
    });
  }

  api.use('/products', productRoutes);
  api.use('/analyses', analysisRoutes);
  api.use('/routine', routineRoutes);
  api.use('/reactions', reactionRoutes);
  api.use('/admin', adminRoutes);
  api.use('/', skinRoutes);
  api.use((req, res, next) => next(new HttpError(404, 'Not found.')));
  app.use('/api', api);

  // In production Express also serves the built React app.
  if (existsSync(clientDist)) {
    app.use('/assets', express.static(`${clientDist}/assets`, { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(clientDist, { index: false }));
    app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: clientDist }));
  }

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status ?? 500;
    if (status >= 500) console.error(err);   // details go to the server log, not to the browser
    res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side. Please try again.' : err instanceof HttpError ? err.message : 'The request could not be read.', code: err instanceof HttpError ? err.code : undefined });
  });
  return app;
}
