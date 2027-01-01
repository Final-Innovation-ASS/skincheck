import { useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { CalendarDays, FlaskConical, GitCompareArrows, History, House, LayoutDashboard, Menu, Package, RotateCcw, SmilePlus, Sparkles, TimerOff, X } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ROLES } from '../labels.js';
import { useAction } from './ui.jsx';

function DemoBar() {
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [run, busy] = useAction();
  const current = user?.role ?? 'guest';
  const change = (role) => run(async () => {
    await api('/demo/switch', { method: 'POST', body: { role } });
    await refresh();
    navigate(role === 'admin' ? '/admin' : '/');
  });
  const reset = () => run(async () => {
    await api('/demo/reset', { method: 'POST' });
    navigate('/');
    await refresh();
  }, 'Demo data is back to the start.');
  const expire = () => run(() => api('/demo/expire', { method: 'POST' }));
  return (
    <aside className="demo-bar" aria-label="Demo controls">
      <div className="wrap">
        <span>Demo: view as</span>
        <div role="group" aria-label="Switch role">
          {Object.entries(ROLES).map(([role, label]) => (
            <button key={role} disabled={busy} aria-pressed={current === role} onClick={() => change(role)}>{label}</button>
          ))}
        </div>
        {user && <button className="reset" onClick={expire} disabled={busy}><TimerOff size={14} aria-hidden /> Test session expiry</button>}
        <button className="reset" onClick={reset} disabled={busy}><RotateCcw size={14} aria-hidden /> Reset demo data</button>
      </div>
    </aside>
  );
}

// Where a signed-in person is allowed to be. Admins only have the dashboard,
// and members start with their skin profile because every result depends on it.
const ALWAYS_OPEN = ['/about', '/privacy', '/account', '/premium', '/profile/edit'];
function redirectFor(user, pathname) {
  if (user?.role === 'admin') return ['/admin', '/about', '/privacy'].includes(pathname) ? null : '/admin';
  if (user && !user.has_profile && !ALWAYS_OPEN.includes(pathname)) return '/profile/edit';
  return null;
}

export default function Layout() {
  const { user, demoMode, refresh } = useAuth();
  const [open, setOpen] = useState(false);
  const [run] = useAction();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);

  const isAdmin = user?.role === 'admin';
  const redirect = redirectFor(user, pathname);
  const links = !user ? [['/', 'Home', House], ['/ingredients', 'Ingredients', FlaskConical]]
    : isAdmin ? [['/admin', 'Admin dashboard', LayoutDashboard]]
      : !user.has_profile ? []
        : [['/', 'Home', House], ['/profile', 'My Profile', SmilePlus], ['/ingredients', 'My Products', Package], ['/checker', 'Checker', GitCompareArrows], ['/routine', 'My Routine', CalendarDays], ['/history', 'History', History]];
  const signOut = () => run(async () => {
    await api('/auth/logout', { method: 'POST' });
    await refresh();
    navigate('/');
  }, 'You are signed out.');

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      {demoMode && <DemoBar />}
      <header className="site-head">
        <div className="wrap">
          <Link to="/" className="brand"><img src="/favicon.svg" alt="" width="36" height="36" />SkinCheck</Link>
          <button className="icon-btn menu-btn" aria-expanded={open} aria-controls="nav" aria-label="Menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
          <nav id="nav" className={open ? 'open' : ''} aria-label="Main">
            {links.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === '/'}><Icon size={22} strokeWidth={1.800} aria-hidden />{label}</NavLink>)}
            {(!user || user.role === 'free') && <NavLink to="/premium" className="go-premium"><Sparkles size={16} aria-hidden /> {user ? 'Try Premium' : 'Premium'}</NavLink>}
            <span className="account">
              {user ? (
                <>
                  {!isAdmin && <NavLink to="/account" className="me">
                    {user.avatar_url ? <img src={user.avatar_url} alt="" referrerPolicy="no-referrer" /> : <i aria-hidden>{user.name[0]}</i>}
                    Account{user.role === 'premium' && <small className="plan-badge">Premium</small>}
                  </NavLink>}
                  <button className="btn small" onClick={signOut}>Sign out</button>
                </>
              ) : <Link className="btn small primary" to="/login">Sign in</Link>}
            </span>
          </nav>
        </div>
      </header>
      <main id="main" className="wrap" key={`${user?.id}-${user?.role}`}>{redirect ? <Navigate to={redirect} replace /> : <Outlet />}</main>
      <footer className="site-foot">
        <div className="wrap">
          <p><strong>SkinCheck gives general information, not a medical diagnosis.</strong> Results depend on the ingredient list you enter. We cannot see the strength of each ingredient. If your skin reacts badly, stop and see a dermatologist.</p>
          <p><Link to="/about">Safety &amp; sources</Link> · <Link to="/privacy">Privacy policy</Link></p>
        </div>
      </footer>
    </>
  );
}
