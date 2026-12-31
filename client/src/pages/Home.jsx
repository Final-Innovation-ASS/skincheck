import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, CalendarDays, Check, GitCompareArrows, PackagePlus, Plus, UserRound } from 'lucide-react';
import { useLoad } from '../api.js';
import { useAuth } from '../auth.jsx';
import { CONCERNS, PRODUCT_TYPES } from '../labels.js';
import { ConcernIcon } from '../components/icons.jsx';
import { SkinSummary } from './Results.jsx';
import ProductIcon from '../components/ProductIcon.jsx';
import { Loaded, Notice } from '../components/ui.jsx';

export default function Home() {
  const { user } = useAuth();
  useEffect(() => { document.title = 'SkinCheck: smart skincare, better decisions'; }, []);
  return user ? <Dashboard user={user} /> : <Landing />;
}

const EXAMPLES = [
  { name: 'BHA Serum', type: 'serum', list: ['Water', 'Niacinamide', 'Salicylic Acid', 'Panthenol'] },
  { name: 'Exfoliating Toner', type: 'toner', list: ['Water', 'Glycerin', 'Salicylic Acid', 'Allantoin'] },
  { name: 'Acne Treatment', type: 'treatment', list: ['Water', 'Salicylic Acid', 'Zinc PCA'] },
  { name: 'Barrier Moisturizer', type: 'moisturizer', list: ['Water', 'Glycerin', 'Ceramide NP'] },
];

/** A fixed example guests can play with. The real checker runs on the server after sign-in. */
function TryIt() {
  const [chosen, setChosen] = useState(['BHA Serum', 'Exfoliating Toner']);
  const toggle = (name) => setChosen(chosen.includes(name) ? chosen.filter((x) => x !== name) : [...chosen, name]);
  const repeated = EXAMPLES.filter((p) => chosen.includes(p.name) && p.list.includes('Salicylic Acid')).length;
  return (
    <div className="try-it">
      <p className="try-title">Try it: tap the products you use</p>
      {EXAMPLES.map((p) => {
        const on = chosen.includes(p.name);
        return (
          <button key={p.name} type="button" className="label-card" aria-pressed={on} onClick={() => toggle(p.name)}>
            <ProductIcon type={p.type} />
            <span><b>{p.name}</b>
              <small>{p.list.map((x, n) => <span key={x}>{on && repeated > 1 && x === 'Salicylic Acid' ? <mark>{x}</mark> : x}{n < p.list.length - 1 ? ', ' : ''}</span>)}</small>
            </span>
            <i aria-hidden>{on && <Check size={16} strokeWidth={3} />}</i>
          </button>
        );
      })}
      <div className={`try-result ${repeated > 1 ? 'caution' : 'good'}`} role="status">
        {chosen.length < 2 ? 'Choose two or more products to compare them.'
          : repeated > 1 ? <><b>Salicylic Acid is in {repeated} of these products.</b> Using them together may dry or irritate your skin.</>
            : <><b>Nothing repeated here.</b> No known concerns between these products.</>}
      </div>
    </div>
  );
}

function Landing() {
  return (
    <div className="landing">
      <section className="hero">
        <div>
          <h1>Do your skincare products get along?</h1>
          <p>Two good products can irritate your skin when they repeat the same ingredient. We read the labels for you.</p>
          <div className="row">
            <Link className="btn primary" to="/register">Check my products free</Link>
            <Link className="btn" to="/ingredients">Look up an ingredient</Link>
          </div>
        </div>
        <TryIt />
      </section>

      <section>
        <h2>What bothers your skin?</h2>
        <ul className="concern-grid">{Object.entries(CONCERNS).map(([key, label]) => <li key={key}><ConcernIcon name={key} size={84} />{label}</li>)}</ul>
      </section>

      <section>
        <h2>Three steps, no brand promotion</h2>
        <ol className="steps">
          <li><UserRound size={40} strokeWidth={1.500} aria-hidden /><h3>Describe your skin</h3><p>Three quick questions.</p></li>
          <li><PackagePlus size={40} strokeWidth={1.500} aria-hidden /><h3>Add what you use</h3><p>Paste the list from the label.</p></li>
          <li><GitCompareArrows size={40} strokeWidth={1.500} aria-hidden /><h3>Check and plan</h3><p>See what repeats, then plan your day.</p></li>
        </ol>
      </section>

      <section className="band">
        <div>
          <h2>Made for sensitive and acne-prone skin</h2>
          <p>Every safety warning is free, and we never promote brands.</p>
        </div>
        <Link className="btn" to="/about">How our rules work <ArrowRight size={16} aria-hidden /></Link>
      </section>
    </div>
  );
}

function Dashboard({ user }) {
  const products = useLoad('/products');
  const reports = useLoad('/analyses');
  const routine = useLoad('/routine');
  const profile = useLoad('/profile');
  const all = { data: products.data && reports.data && routine.data && profile.data, error: products.error ?? reports.error ?? routine.error ?? profile.error };
  const reload = () => Promise.all([products, reports, routine, profile].map((x) => x.reload()));
  return (
    <Loaded state={{ ...all, reload }}>{() => (
      <Overview user={user} products={products.data.products} reports={reports.data.items} routine={routine.data} profile={profile.data.profile} />
    )}</Loaded>
  );
}

function Overview({ user, products, reports, routine, profile }) {
  const warnings = routine.notes.filter((n) => n.level !== 'info');
  const steps = [
    { done: true, title: 'Describe your skin', icon: UserRound, to: '/profile/edit' },
    { done: products.length >= 2, title: 'Add your products', icon: PackagePlus, to: '/checker?mode=add', button: 'Add a product',
      headline: products.length ? 'Add one more product to compare' : 'Next, add the products you use', text: 'Two products are enough to start.' },
    { done: reports.length > 0, title: 'Check them together', icon: GitCompareArrows, to: '/checker?mode=compare', button: 'Check compatibility',
      headline: 'See if your products get along', text: `You have saved ${products.length} products. One click shows what repeats.` },
    { done: routine.steps.length > 0, title: 'Plan your routine', icon: CalendarDays, to: '/routine', button: 'Plan my routine',
      headline: 'Put your products in order', text: 'Choose what to use in the morning and evening. We will warn you about clashes.' },
  ];
  const next = steps.find((s) => !s.done);
  return (
    <div className="stack">
      <section className="welcome">
        <p>Hello, {user.name}</p>
        {next ? (
          <><h1>{next.headline}</h1><p>{next.text}</p><Link className="btn primary" to={next.to}>{next.button} <ArrowRight size={16} aria-hidden /></Link></>
        ) : warnings.length ? (
          <><h1>{warnings.length === 1 ? 'One thing' : `${warnings.length} things`} to look at in your routine</h1><p>{warnings[0].message}</p><Link className="btn primary" to="/routine">See what to change <ArrowRight size={16} aria-hidden /></Link></>
        ) : (
          <><h1>Your routine has no known conflicts</h1><p>Bought something new? Check it before you use it.</p><Link className="btn primary" to="/checker?mode=add">Check a new product <ArrowRight size={16} aria-hidden /></Link></>
        )}
        {next && (
          <ol className="journey">{steps.map((s) => (
            <li key={s.title} className={s.done ? 'done' : s === next ? 'next' : ''} aria-current={s === next ? 'step' : undefined}>
              <i aria-hidden><s.icon size={24} strokeWidth={1.800} />{s.done && <em><Check size={12} strokeWidth={4} /></em>}</i>
              <Link to={s.to}>{s.title}</Link>{s.done && <span className="visually-hidden"> (done)</span>}
            </li>
          ))}</ol>
        )}
      </section>

      {next && warnings.length > 0 && (
        <Notice tone={warnings[0].level} title={`In your routine: ${warnings[0].title.toLowerCase()}`} action={<Link className="btn small" to="/routine">Open routine</Link>}>{warnings[0].message}</Notice>
      )}

      <div className="grid two">
        <section className="card">
          <h2>My products</h2>
          <p className="muted">{products.length} of {user.limits.maxProducts} saved</p>
          <ul className="mini-products">
            {products.slice(0, 4).map((p) => <li key={p.id}><Link to={`/products/${p.id}`}><ProductIcon type={p.type} /><span><b>{p.name}</b><small>{PRODUCT_TYPES[p.type]}</small></span></Link></li>)}
          </ul>
          <div className="row">
            <Link className="btn" to="/checker?mode=add"><Plus size={16} aria-hidden /> Add product</Link>
            {products.length > 1 && <Link className="btn" to="/checker?mode=compare">Check compatibility</Link>}
            {products.length > 4 && <Link to="/ingredients">See all {products.length}</Link>}
          </div>
        </section>
        <section className="card">
          <h2>My skin</h2>
          <SkinSummary profile={profile} />
          <div className="row"><Link className="btn" to="/profile">View my guide</Link></div>
        </section>
      </div>
    </div>
  );
}
