// Gives an existing account the admin role. Only someone with access to the server can run this.
//   npm run make-admin -- alice@example.com
import { pool, one } from './db.js';
import { closeSessions } from './auth/session.js';

const email = (process.argv[2] ?? '').trim().toLowerCase();
const user = email && await one(`UPDATE users SET role = 'admin' WHERE lower(email) = $1 AND NOT is_demo RETURNING id, name`, [email]);
if (user) {
  await closeSessions('user_id = $2', [user.id], 'role_changed');
  console.log(`${user.name} (${email}) is now an admin. Sign in again to open the admin dashboard.`);
} else {
  console.error(email ? `No account uses ${email}. Create it on the website first.` : 'Add the email: npm run make-admin -- alice@example.com');
  process.exitCode = 1;
}
await pool.end();
