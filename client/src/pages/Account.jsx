import { Link, useNavigate } from 'react-router';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { ROLES, formatDate, formatTime } from '../labels.js';
import { PageHead, useAction, useFeedback } from '../components/ui.jsx';

export default function Account() {
  const { user, session, refresh } = useAuth();
  const [run, busy] = useAction();
  const { ask } = useFeedback();
  const navigate = useNavigate();
  const remove = async () => {
    if (!await ask({ title: 'Delete your account?', text: 'This permanently deletes your profile, products, routine, reports and diary. You cannot undo this.', confirm: 'Delete my account' })) return;
    run(async () => { await api('/auth/account', { method: 'DELETE' }); await refresh(); navigate('/'); }, 'Your account was deleted.');
  };
  return (
    <div className="narrow stack">
      <PageHead title="Account" />
      <section className="card">
        <dl>
          <dt>Name</dt><dd>{user.name}</dd>
          <dt>Email</dt><dd>{user.email}</dd>
          <dt>Signs in with</dt><dd>{user.is_demo ? 'Demo switcher' : [user.has_google && 'Google', user.has_password && 'Email and password'].filter(Boolean).join(', ')}</dd>
          <dt>Plan</dt><dd>{ROLES[user.role]}</dd>
          <dt>This session</dt><dd>Started {formatTime(session.started_at)}<small>Ends {formatTime(session.ends_at)} at the latest, or sooner if you are inactive.</small></dd>
          <dt>Member since</dt><dd>{formatDate(user.created_at)}</dd>
        </dl>
        <Link className="btn" to="/premium">See plans</Link>
      </section>
      <section className="card">
        <h2>Delete account</h2>
        {user.is_demo ? <p>This is a shared demo account, so it cannot be deleted. Use “Reset demo data” at the top to start again.</p>
          : <><p>Deletes everything we store about you, right away. <Link to="/privacy">Read how we use your data</Link>.</p><button className="btn danger" disabled={busy} onClick={remove}>Delete my account</button></>}
      </section>
    </div>
  );
}
