// Password hashing with scrypt (built into Node.js, recommended by OWASP).
// Only the hash and a random salt are stored, so nobody can read a password from the database.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const KEY_LENGTH = 32;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password.normalize('NFKC'), salt, KEY_LENGTH, COST);
  return `scrypt$${COST.N}$${COST.r}$${COST.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

let dummy;
export async function verifyPassword(password, stored) {
  // When the account does not exist, do the same work anyway, so response time does not reveal it.
  const target = stored ?? (dummy ??= await hashPassword('no such account'));
  const [, N, r, p, salt, key] = target.split('$');
  const expected = Buffer.from(key, 'base64');
  const actual = await derive(password.normalize('NFKC'), Buffer.from(salt, 'base64'), expected.length,
    { N: +N, r: +r, p: +p, maxmem: COST.maxmem });
  return timingSafeEqual(actual, expected) && Boolean(stored);
}
