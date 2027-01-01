import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { LogIn, UserPlus } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Field, Notice } from '../components/ui.jsx';

const GOOGLE_ERRORS = {
  google: 'Google sign-in did not finish. Please try again.',
  suspended: 'This account is suspended. Please contact an admin.',
};

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
      <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
      <path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" />
      <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
    </svg>
  );
}

/** One page for both: every "Sign in" and "Create account" button leads here, and both end at the same place. */
export default function SignIn() {
  const { user, googleEnabled, demoAdminLimited, refresh, expired } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  const register = pathname === '/register';
  const title = register ? 'Create your account' : 'Sign in';
  useEffect(() => { document.title = `${title} · SkinCheck`; setError(null); }, [title]);
  // As soon as sign-in succeeds, `user` is set and this sends the person on: first the skin profile, then the page they wanted.
  if (user) return <Navigate to={user.has_profile || user.role === 'admin' ? state?.from ?? '/' : '/profile/edit'} replace />;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(register ? '/auth/register' : '/auth/login', { method: 'POST', body: form });
      await refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  const googleError = GOOGLE_ERRORS[params.get('error')];

  return (
    <section className="sign-in card">
      <h1>Welcome to SkinCheck</h1>
      <div className="switch" role="group" aria-label="Sign in or create an account">
        <button type="button" aria-pressed={!register} onClick={() => navigate('/login', { replace: true, state })}><LogIn size={18} aria-hidden /> Sign in</button>
        <button type="button" aria-pressed={register} onClick={() => navigate('/register', { replace: true, state })}><UserPlus size={18} aria-hidden /> Create account</button>
      </div>
      {expired && !error && <Notice tone="caution" title="Your session has expired">Sign in again to continue where you left off.</Notice>}
      {(error || googleError) && <Notice tone="alert">{error ?? googleError}</Notice>}
      <form className="stack" onSubmit={submit}>
        {register && <Field label="Name"><input required maxLength={80} autoComplete="name" value={form.name} onChange={set('name')} /></Field>}
        <Field label="Email"><input required type="email" autoComplete="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Password" hint={register ? 'At least 8 characters.' : undefined}>
          <input required type="password" minLength={register ? 8 : 1} maxLength={200} autoComplete={register ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />
        </Field>
        <button className="btn primary" disabled={busy}>{busy ? 'One moment…' : register ? 'Create my account' : 'Sign in to my account'}</button>
      </form>
      {googleEnabled && <><div className="or"><span>or</span></div><a className="btn google" href="/api/auth/google"><GoogleLogo /> Continue with Google</a></>}
      {register && <p className="muted small">We store your skin profile to give you results. <Link to="/privacy">How we use your data</Link>.</p>}
      {register && demoAdminLimited && <p className="muted small">This is a demo website: anyone can open the admin page and see your name and part of your email.</p>}
    </section>
  );
}
