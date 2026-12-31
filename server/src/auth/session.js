// Session management. After sign-in the browser holds a random token in an HttpOnly cookie,
// and the database holds only the SHA-256 hash of that token.
//
// A session expires in two ways:
//   idle:    no activity for SESSION_IDLE_MINUTES
//   maximum: SESSION_MAX_HOURS after signing in, even with activity
import { createHash, randomBytes } from 'node:crypto';
import { config } from '../config.js';
import { one, pool, query } from '../db.js';

const COOKIE = 'skincheck_session';
const hash = (token) => createHash('sha256').update(token).digest('hex');
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: config.isHttps, path: '/' };

export function readCookie(req, name) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const at = part.indexOf('=');
    if (at > 0 && part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return null;
}

export async function startSession(req, res, userId) {
  await endSession(req, res);   // always a fresh token on sign-in, which prevents session fixation
  const token = randomBytes(32).toString('base64url');
  await query(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(secs => $3))`, [hash(token), userId, config.sessionMaxSeconds]);
  await query('UPDATE users SET last_login_at = now() WHERE id = $1', [userId]);
  await query(`INSERT INTO admin_sign_ins (session_hash, name, email, is_demo)
    SELECT $1, name, email, is_demo FROM users WHERE id = $2 AND role = 'admin'`, [hash(token), userId]);
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: config.sessionMaxSeconds * 1000 });
}

/**
 * Every session ends here, so the admin sign-in history is always complete.
 * `where` is fixed text from our own code; its values start at $2.
 */
export const closeSessions = (where, values, reason, db = pool) => db.query(
  `WITH gone AS (
     DELETE FROM sessions WHERE ${where}
     RETURNING token_hash, least(expires_at, last_seen_at + make_interval(secs => $1)) AS limit_at
   )
   UPDATE admin_sign_ins a SET ended_at = least(now(), gone.limit_at),
     end_reason = CASE WHEN gone.limit_at <= now() THEN 'expired' ELSE '${reason}' END
   FROM gone WHERE a.session_hash = gone.token_hash AND a.ended_at IS NULL`, [config.sessionIdleSeconds, ...values]);

export async function endSession(req, res) {
  const token = readCookie(req, COOKIE);
  if (token) await closeSessions('token_hash = $2', [hash(token)], 'signed_out');
  res.clearCookie(COOKIE, cookieOptions);
}

const ALIVE = 'token_hash = $1 AND expires_at > now() AND last_seen_at > now() - make_interval(secs => $2)';
const TIME_LEFT = `ceil(extract(epoch FROM last_seen_at + make_interval(secs => $2) - now()))::int AS idle_left,
                   ceil(extract(epoch FROM expires_at - now()))::int AS max_left`;

/** Tells the browser how many seconds are left, so it can warn the person and then sign them out. */
export const sendTimeLeft = (res, idle, max) => res.set('X-Session-Left', `${idle},${max}`);

/** Puts the signed-in user on req.user. The role comes from the database every time, never from the browser. */
export async function loadUser(req, res, next) {
  req.user = null;
  const token = readCookie(req, COOKIE);
  if (!token) return next();

  // Every request counts as activity, except the browser quietly asking "is my session still alive?".
  const values = [hash(token), config.sessionIdleSeconds];
  const session = req.method === 'GET' && req.path === '/auth/session'
    ? await one(`SELECT user_id, created_at, expires_at, ${TIME_LEFT} FROM sessions WHERE ${ALIVE}`, values)
    : await one(`UPDATE sessions SET last_seen_at = now() WHERE ${ALIVE} RETURNING user_id, created_at, expires_at, ${TIME_LEFT}`, values);
  const user = session && await one(
    `SELECT id, email, name, avatar_url, role, is_demo, created_at,
            password_hash IS NOT NULL AS has_password, google_sub IS NOT NULL AS has_google,
            EXISTS (SELECT 1 FROM skin_profiles WHERE user_id = users.id) AS has_profile
     FROM users WHERE id = $1 AND status = 'active'`, [session.user_id]);

  if (user) {
    req.user = user;
    req.session = { started_at: session.created_at, ends_at: session.expires_at };
    sendTimeLeft(res, session.idle_left, session.max_left);
  } else {
    req.sessionExpired = true;
    await endSession(req, res);
  }
  next();
}

/** Demo only: makes this session end soon, to show what expiration looks like. */
export async function expireSoon(req, res, seconds) {
  await query('UPDATE sessions SET last_seen_at = now() - make_interval(secs => $2) WHERE token_hash = $1',
    [hash(readCookie(req, COOKIE)), config.sessionIdleSeconds - seconds]);
  sendTimeLeft(res, seconds, config.sessionMaxSeconds);
}

export async function deleteExpiredSessions() {
  await closeSessions('expires_at <= now() OR last_seen_at <= now() - make_interval(secs => $1)', [], 'expired');
  await query("DELETE FROM admin_sign_ins WHERE signed_in_at < now() - interval '90 days'");
}
