// Small helpers shared by the routes.
import { z } from 'zod';

export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Checks the request body against a schema. Unknown fields are dropped. */
export function parseBody(schema, req) {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new HttpError(400, issue.message, 'invalid');
  }
  return result.data;
}

const uuid = z.uuid();
export function idParam(req) {
  if (!uuid.safeParse(req.params.id).success) throw new HttpError(404, 'Not found.');
  return req.params.id;
}
export function intParam(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw new HttpError(404, 'Not found.');
  return id;
}

export const text = (label, max, min = 1) =>
  z.string({ error: `${label} is required.` }).trim()
    .min(min, min > 1 ? `${label} needs at least ${min} characters.` : `${label} is required.`)
    .max(max, `${label} can be at most ${max} characters.`);

const signInError = (req) => (req.sessionExpired
  ? new HttpError(401, 'Your session has expired. Please sign in again.', 'expired')
  : new HttpError(401, 'Please sign in to continue.', 'signin'));

export const requireUser = (req, res, next) => next(req.user ? undefined : signInError(req));

/** Free and Premium users. Admins only manage the website, so they have no skincare pages of their own. */
export const requireMember = (req, res, next) =>
  next(!req.user ? signInError(req) : req.user.role === 'admin' ? new HttpError(403, 'Admin accounts only use the admin dashboard.') : undefined);

export const requireAdmin = (req, res, next) =>
  next(!req.user ? signInError(req) : req.user.role !== 'admin' ? new HttpError(403, 'Only admins can do this.') : undefined);
