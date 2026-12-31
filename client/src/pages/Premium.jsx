import { Link } from 'react-router';
import { CalendarDays, Check, Search, Sparkles } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { PageHead, useAction } from '../components/ui.jsx';

export default function Premium() {
  const { user, plans: { free, premium }, demoMode, refresh } = useAuth();
  const [run, busy] = useAction();
  const change = (plan, message) => run(async () => { await api('/auth/plan', { method: 'POST', body: { plan } }); await refresh(); }, message);
  const yes = <Check size={20} aria-label="Included" />;
  const rows = [
    ['Skin profile & recommendations', yes, yes],
    ['Ingredient checker', yes, yes],
    ['All safety warnings', yes, yes],
    ['Saved products', free.maxProducts, premium.maxProducts],
    ['Products in one comparison', free.maxCompare, premium.maxCompare],
    ['Ingredient-by-product table', '—', yes],
    ['Routine planner', 'Morning & evening', 'Weekdays, calendar & auto-build'],
    ['Report history', `Latest ${free.historyItems}`, `Latest ${premium.historyItems}`],
    ['Skin diary', `Last ${free.diaryDays} days`, 'Everything, with patterns'],
  ];
  return (
    <div className="stack">
      <PageHead title="Premium: less guessing, more planning">฿79 a month. Every safety warning stays free.</PageHead>
      <section className="offer split">
        {!user && <><div><h2>Start free</h2><p>You can upgrade later from your account.</p></div><Link className="btn primary" to="/register">Create account</Link></>}
        {user?.role === 'free' && (demoMode
          ? <><div><h2>Try Premium</h2><p>Payment is not part of this university project, so this turns Premium on without charging you.</p></div><button className="btn primary" disabled={busy} onClick={() => change('premium', 'Premium is on.')}>Turn on Premium</button></>
          : <div><h2>Premium is coming soon</h2><p>Online payment is not available yet. An admin can upgrade your account.</p></div>)}
        {user?.role === 'premium' && <><div><h2>You are on Premium</h2><p>If you go back to Free, your data is kept, but older items are hidden.</p></div><button className="btn" disabled={busy} onClick={() => change('free', 'You are on the Free plan.')}>Switch to Free</button></>}
      </section>
      <div className="grid three">
        <article className="benefit"><CalendarDays size={26} aria-hidden /><h3>See your whole week</h3><p>A calendar shows what to use each morning and evening, day by day.</p></article>
        <article className="benefit"><Sparkles size={26} aria-hidden /><h3>Get a routine built for you</h3><p>We arrange your saved products and keep strong ingredients on different days.</p></article>
        <article className="benefit"><Search size={26} aria-hidden /><h3>Find what bothers your skin</h3><p>Your diary looks for ingredients shared by the products you reacted to.</p></article>
      </div>
      <h2>Compare the plans</h2>
      <div className="scroll"><table className="plans">
        <thead><tr><td /><th>Free<small>฿0</small></th><th className="hl">Premium<small>฿79 a month</small></th></tr></thead>
        <tbody>{rows.map(([label, a, b]) => <tr key={label}><th scope="row">{label}</th><td>{a}</td><td className="hl">{b}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}
