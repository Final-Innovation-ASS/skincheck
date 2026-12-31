// Google sign-in (OAuth 2.0 authorization code flow with PKCE).
// The client secret is only used here, on the server. The browser never sees it.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { config } from '../config.js';
import { transaction } from '../db.js';
import { HttpError } from '../http.js';
import { closeSessions, readCookie, startSession } from './session.js';

const COOKIE = 'skincheck_oauth';
const CALLBACK = '/api/auth/google/callback';
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: config.isHttps, path: '/api/auth/google' };
const random = () => randomBytes(32).toString('base64url');
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const createGoogleClient = () => new OAuth2Client({
  clientId: config.googleClientId,
  clientSecret: config.googleClientSecret,
  redirectUri: config.publicUrl + CALLBACK,
});

export function googleRoutes(router, client) {
  // Step 1: send the user to Google.
  router.get('/google', (req, res) => {
    if (!client) throw new HttpError(404, 'Google sign-in is not set up yet.');
    const [state, nonce, verifier] = [random(), random(), random()];
    res.cookie(COOKIE, [state, nonce, verifier].join('.'), { ...cookieOptions, maxAge: 600_000 });
    res.redirect(client.generateAuthUrl({
      scope: ['openid', 'email', 'profile'],
      state, nonce,
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      prompt: 'select_account',
    }));
  });

  // Step 2: Google sends the user back with a one-time code.
  router.get('/google/callback', async (req, res) => {
    const [state, nonce, verifier] = (readCookie(req, COOKIE) ?? '').split('.');
    res.clearCookie(COOKIE, cookieOptions);
    try {
      if (!client || !req.query.code || !same(state, req.query.state)) throw new Error('state check failed or sign-in was cancelled');
      const { tokens } = await client.getToken({ code: String(req.query.code), codeVerifier: verifier });
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: config.googleClientId });
      const person = ticket.getPayload();
      if (person.nonce !== nonce) throw new Error('nonce check failed');
      if (!person.email_verified) throw new Error('email is not verified');
      const user = await findOrCreate(person);
      if (user.status !== 'active') return res.redirect('/login?error=suspended');
      await startSession(req, res, user.id);
      res.redirect(user.is_new ? '/profile' : '/');
    } catch (err) {
      console.error('Google sign-in failed:', err.message);
      res.redirect('/login?error=google');
    }
  });
}

const findOrCreate = (person) => transaction(async (db) => {
  const email = person.email.toLowerCase();
  const isAdmin = config.adminEmails.includes(email);
  let user = (await db.query('SELECT * FROM users WHERE google_sub = $1', [person.sub])).rows[0];
  if (!user) {
    user = (await db.query('SELECT * FROM users WHERE lower(email) = $1', [email])).rows[0];
    if (user?.google_sub) throw new Error('email belongs to another Google account');
    if (user) {
      // The password account never proved it owns this email, but Google just did.
      // Remove the old password and sessions so a stranger who registered first is locked out.
      await db.query('UPDATE users SET google_sub = $2, password_hash = NULL WHERE id = $1', [user.id, person.sub]);
      await closeSessions('user_id = $2', [user.id], 'signed_out', db);
    } else {
      user = (await db.query('INSERT INTO users (email, name, avatar_url, google_sub) VALUES ($1, $2, $3, $4) RETURNING *',
        [email, person.name || email.split('@')[0], person.picture ?? null, person.sub])).rows[0];
      user.is_new = true;
    }
  }
  if (isAdmin && user.role !== 'admin') await db.query(`UPDATE users SET role = 'admin' WHERE id = $1`, [user.id]);
  return user;
});
