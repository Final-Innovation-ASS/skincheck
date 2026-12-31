import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { one, query } from '../db.js';
import { HttpError, parseBody, requireUser, text } from '../http.js';
import { limitsFor, PLANS } from '../plans.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { closeSessions, endSession, startSession } from '../auth/session.js';
import { googleRoutes } from '../auth/google.js';

const email = z.string({ error: 'Email is required.' }).trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.'));
const registerSchema = z.object({ name: text('Name', 80), email, password: z.string({ error: 'Password is required.' }).min(8, 'Use at least 8 characters for your password.').max(200, 'Password is too long.') });
const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required.').max(200) });

export function authRoutes({ googleClient }) {
  const router = Router();
  // Slows down password guessing. Successful sign-ins do not count.
  const guard = rateLimit({
    windowMs: 15 * 60_000, limit: 20, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false,
    message: { error: 'Too many attempts. Please wait 15 minutes and try again.' },
  });

  router.get('/me', (req, res) => {
    const u = req.user;
    res.json({
      user: u && { ...u, limits: limitsFor(u) },
      session: req.session ?? null,
      expired: Boolean(req.sessionExpired),
      plans: { free: PLANS.free, premium: PLANS.premium },
      demoMode: config.demoMode,
      demoAdminLimited: config.demoMode && config.demoAdminLimited,
      googleEnabled: Boolean(googleClient),
    });
  });

  // The browser asks this before signing someone out. It does not count as activity (see loadUser).
  router.get('/session', (req, res) => res.json({ active: Boolean(req.user) }));
  // The person is reading or typing without loading anything: keep the session alive.
  router.post('/session', requireUser, (req, res) => res.json({ active: true }));

  router.post('/register', guard, async (req, res) => {
    const body = parseBody(registerSchema, req);
    const user = await one(
      `INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (lower(email)) DO NOTHING RETURNING id`,
      [body.email, body.name, await hashPassword(body.password)]);
    if (!user) throw new HttpError(409, 'This email already has an account. Try signing in instead.');
    await startSession(req, res, user.id);
    res.status(201).json({ ok: true });
  });

  router.post('/login', guard, async (req, res) => {
    const body = parseBody(loginSchema, req);
    const user = await one('SELECT id, password_hash, status FROM users WHERE lower(email) = $1', [body.email]);
    if (!(await verifyPassword(body.password, user?.password_hash))) {
      throw new HttpError(401, 'Email or password is incorrect. If you joined with Google, use the Google button.');
    }
    if (user.status !== 'active') throw new HttpError(403, 'This account is suspended. Please contact an admin.');
    await startSession(req, res, user.id);
    res.json({ ok: true });
  });

  router.post('/logout', async (req, res) => {
    await endSession(req, res);
    res.json({ ok: true });
  });

  // There is no payment in this project. In demo mode the plan switches at once.
  router.post('/plan', requireUser, async (req, res) => {
    const { plan } = parseBody(z.object({ plan: z.enum(['free', 'premium']) }), req);
    if (req.user.role === 'admin') throw new HttpError(400, 'Admin accounts already include every feature.');
    if (plan === 'premium' && !config.demoMode) throw new HttpError(403, 'Online payment is not available yet. Please contact an admin.');
    await query('UPDATE users SET role = $2 WHERE id = $1', [req.user.id, plan]);
    res.json({ ok: true });
  });

  router.delete('/account', requireUser, async (req, res) => {
    if (req.user.is_demo) throw new HttpError(400, 'Demo accounts are shared, so they cannot be deleted.');
    await closeSessions('user_id = $2', [req.user.id], 'deleted');
    await query('DELETE FROM users WHERE id = $1', [req.user.id]);   // related rows are removed by ON DELETE CASCADE
    await endSession(req, res);
    res.json({ ok: true });
  });

  googleRoutes(router, googleClient);
  return router;
}
