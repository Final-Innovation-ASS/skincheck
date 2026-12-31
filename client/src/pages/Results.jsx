import { Link } from 'react-router';
import { Ban, Pencil, Plus } from 'lucide-react';
import { useLoad } from '../api.js';
import { CONCERNS, PRODUCT_TYPES, SKIN_TYPES } from '../labels.js';
import { ConcernIcon, ConcernList, FunctionIcon, SkinTypeIcon } from '../components/icons.jsx';
import ProductIcon from '../components/ProductIcon.jsx';
import { Empty, Loaded, PageHead } from '../components/ui.jsx';

const Cards = ({ items, tone = '' }) => (
  <div className="grid three">{items.map((x) => (
    <article className={`card ingredient ${tone}`} key={x.id}>
      <FunctionIcon name={x.functions[0]} size={26} />
      <div>
        <h3>{x.name}</h3>
        <p className="small">{x.functions.join(' / ')}</p>
        {tone !== 'out' && x.concerns.length ? <ConcernList names={x.concerns} /> : <p className="small">{x.why}</p>}
        {tone === 'butter' && x.precautions && <p className="small">{x.precautions}</p>}
      </div>
    </article>
  ))}</div>
);

/** The skin at a glance: face, concerns and irritants as pictures. Also used on the homepage. */
export function SkinSummary({ profile }) {
  return (
    <ul className="skin-summary">
      <li><SkinTypeIcon name={profile.skin_type} size={64} />{SKIN_TYPES[profile.skin_type][0]} skin</li>
      {profile.concerns.map((c) => <li key={c}><ConcernIcon name={c} size={56} />{CONCERNS[c]}</li>)}
      {profile.irritants.map((x) => <li key={x}><span className="avoid"><Ban size={30} aria-hidden /></span>Avoid {x}</li>)}
    </ul>
  );
}

export default function Results() {
  const state = useLoad('/recommendations');
  return (
    <div className="stack">
      <PageHead title="Your skin guide" actions={<Link className="btn" to="/profile/edit"><Pencil size={16} aria-hidden /> Edit skin profile</Link>} />
      <Loaded state={state}>{(d) => (!d.profile
        ? <Empty title="No skin profile yet" action={<Link className="btn primary" to="/profile/edit">Create skin profile</Link>}>Answer three questions to see your guide.</Empty>
        : (
          <>
            <section className="summary"><SkinSummary profile={d.profile} /></section>
            <section>
              <h2>Choose these textures</h2>
              <div className="grid four">{d.productGuide.map((g) => (
                <article className="card guide" key={g.type}><ProductIcon type={g.type} /><p className="muted small">{PRODUCT_TYPES[g.type]}</p><h3>{g.title}</h3><p className="small">{g.why}</p></article>
              ))}</div>
            </section>
            {d.consider.length > 0 && <section><h2>Ingredients to consider</h2><Cards items={d.consider} /></section>}
            {d.slowly.length > 0 && <section><h2>Could help, but start slowly</h2><Cards items={d.slowly} tone="butter" /></section>}
            {d.leftOut.length > 0 && <section><h2>Left out for you</h2><Cards items={d.leftOut} tone="out" /></section>}
            <p className="muted small">These are starting points, not strict rules.</p>
            <section className="card split">
              <h2>Do your products have these?</h2>
              <Link className="btn primary" to="/checker?mode=add"><Plus size={18} aria-hidden /> Add a product</Link>
            </section>
          </>
        ))}</Loaded>
    </div>
  );
}
