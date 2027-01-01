# Security baseline

| Risk | What we do | Where |
|---|---|---|
| Stolen password database | Passwords are hashed with **scrypt** and a random salt | `server/src/auth/password.js` |
| Stolen session database | The browser has a random token; the database has only its **SHA-256 hash** | `server/src/auth/session.js` |
| Someone using a computer you left signed in | **Session expiration**: 30 minutes without activity, and always 24 hours after signing in | `session.js`, `client/src/components/SessionGuard.jsx` |
| JavaScript stealing the session | `HttpOnly` cookie, and a Content Security Policy | `session.js`, `app.js` |
| Fake Google sign-in | `state`, `nonce` and PKCE; Google's signed token is verified | `server/src/auth/google.js` |
| SQL injection | Values are always sent separately from the SQL (`$1`, `$2`) | all routes |
| Another website sending requests (CSRF) | `SameSite=Lax` cookie and a required custom header | `app.js` |
| Password guessing | 20 failed tries per 15 minutes for each IP address | `server/src/routes/auth.js` |
| Seeing another person's data | Every query also checks the user ID | all routes |
| Visitors using the demo admin on a public website | It can only change demo accounts. Real accounts, ingredients and rules are read-only, and real emails are partly hidden. Full control only on your own computer | `config.js` (`demoAdminLimited`), `routes/admin.js` |
| Fake admin or Premium | The role is read from the database on every request | `session.js` |
| Bad input | Every request body is checked with Zod | all routes |
| Secrets on GitHub | Keys exist only in `.env`, which Git ignores | `.gitignore`, `config.js` |

## Hash and encryption are different

A **hash** goes one way: you cannot turn it back into the password. **Encryption** can be reversed with a key. We hash passwords and session tokens because the server only needs to compare them, never read them.

Both use a hash, but not the same one. Passwords are short and guessable, so they need a slow hash (scrypt). Session tokens are 256 random bits, impossible to guess, so a fast hash (SHA-256) is enough.

## Keeping secrets off GitHub

- `.env.example` is on GitHub and shows only the **names** of the settings.
- `.env` holds the real values and stays on your computer or server.
- Before your first push, run this. It should print a line that mentions `.gitignore`:

```bash
git check-ignore -v .env
```

If a secret ever reaches GitHub, deleting the file is not enough because the history keeps it. Create a new secret in the Google Cloud Console and change the database password.

## Known limits

- **Demo mode lets anyone become admin.** That admin sees only demo accounts, but can change the real ingredient database and rules. Turn it off for real visitors with `scripts/aws-demo.sh off`.
- Email addresses are not verified for password accounts. Google accounts are verified by Google.
- There is no "forgot password" email. Users can sign in with Google using the same email address instead.
- On plain HTTP, passwords and cookies travel unencrypted. Use the HTTPS address from the AWS guide.

## Session expiration

Example: Alice signs in at 09:00 and leaves at 09:10.

1. Each request saves the time in `sessions.last_seen_at`. The latest possible end is in `sessions.expires_at` (24 hours after signing in).
2. At 09:39 her browser shows "Are you still there?" with a countdown.
3. At 09:40 the session is over. The website opens the sign-in page with "Your session has expired".
4. After signing in again, she returns to the page she was on.

The **server** decides, not the browser. It rejects an expired session with error 401 even if someone copied the cookie, so changing the JavaScript or the computer clock does not help. The countdown only makes it friendly.

Change the times in `.env` with `SESSION_IDLE_MINUTES` and `SESSION_MAX_HOURS`, then restart the server.

**To show it in class:** in demo mode, click **Test session expiry** in the dark bar. The session then ends in 20 seconds instead of 30 minutes.

## Admin sign-in history

The table `admin_sign_ins` records who signed in as an admin, when, when the session ended, and why (signed out, expired, suspended, deleted or role changed). Only admins are recorded, and rows are deleted after 90 days. It stores no IP address, because we do not need it.

If an admin closes the browser without signing out, the session ends when the inactivity time runs out, and that is the time shown.
