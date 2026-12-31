import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BookOpen, Package, Plus, Search } from 'lucide-react';
import { useLoad } from '../api.js';
import { useAuth } from '../auth.jsx';
import { CONCERNS, PRODUCT_TYPES } from '../labels.js';
import { ConcernIcon, FunctionIcon } from '../components/icons.jsx';
import IngredientDialog from '../components/IngredientDialog.jsx';
import ProductIcon from '../components/ProductIcon.jsx';
import { Empty, Loaded, PageHead, PremiumNote, Tabs } from '../components/ui.jsx';

const TABS = { products: <><Package size={18} aria-hidden /> My products</>, library: <><BookOpen size={18} aria-hidden /> Ingredient library</> };

/** Members see their products first. Guests see only the library. */
export default function Ingredients() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = !user || params.get('tab') === 'library' ? 'library' : 'products';
  return (
    <div className="stack">
      {tab === 'products'
        ? <PageHead title="My products" actions={<Link className="btn primary" to="/checker?mode=add"><Plus size={18} aria-hidden /> Add product</Link>} />
        : <PageHead title="Ingredient library">Saw a name on a label? Look it up here.</PageHead>}
      {user && <Tabs label="Section" options={TABS} value={tab} onChange={(t) => setParams({ tab: t })} />}
      {tab === 'products' ? <Products user={user} /> : <Library user={user} />}
    </div>
  );
}

function Products({ user }) {
  const state = useLoad('/products');
  return (
    <Loaded state={state}>{({ products }) => (products.length === 0
      ? <Empty title="No products yet" action={<Link className="btn primary" to="/checker?mode=add"><Plus size={18} aria-hidden /> Add your first product</Link>}>Add the products you use now to compare them.</Empty>
      : (
        <>
          <p className="muted">{products.length} of {user.limits.maxProducts} products saved</p>
          <div className="grid three">{products.map((p) => (
            <Link className="card product-card" key={p.id} to={`/products/${p.id}`}>
              <ProductIcon type={p.type} />
              <span><h3>{p.name}</h3><small>{[p.brand, PRODUCT_TYPES[p.type]].filter(Boolean).join(' · ')}</small></span>
              <p>{p.actives.length ? p.actives.map((a) => <mark key={a}>{a}</mark>) : <span className="muted small">No actives found</span>}</p>
            </Link>
          ))}</div>
          {user.role === 'free' && products.length >= user.limits.maxProducts && <PremiumNote>Your free list is full. Premium saves up to 50 products.</PremiumNote>}
        </>
      ))}</Loaded>
  );
}

function Library({ user }) {
  const state = useLoad('/ingredients');
  const [search, setSearch] = useState('');
  const [concern, setConcern] = useState('');
  const [open, setOpen] = useState(null);
  const q = search.trim().toLowerCase();
  return (
    <>
      <label className="search"><Search size={18} aria-hidden /><input type="search" aria-label="Search ingredients" placeholder="Search by name, e.g. Vitamin B3" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <div className="concern-filter" role="group" aria-label="Show ingredients for">
        {Object.entries(CONCERNS).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={concern === key} onClick={() => setConcern(concern === key ? '' : key)}><ConcernIcon name={key} size={48} />{label}</button>
        ))}
      </div>
      <Loaded state={state}>{({ ingredients }) => {
        const list = ingredients.filter((i) => (!concern || i.concerns.includes(concern))
          && (!q || [i.inci_name, i.common_name, ...i.aliases, ...i.functions].some((n) => n.toLowerCase().includes(q))));
        return (
          <>
            <p className="muted" role="status">{list.length} {list.length === 1 ? 'ingredient' : 'ingredients'}{concern && ` for ${CONCERNS[concern].toLowerCase()}`}</p>
            {list.length === 0 && <Empty title="Nothing matches">Try another spelling, or clear the filter.</Empty>}
            <div className="library">{list.map((i) => (
              <button key={i.id} onClick={() => setOpen(i)}><FunctionIcon name={i.functions[0]} /><span><b>{i.common_name}</b><small>{i.functions.join(' / ')}</small></span></button>
            ))}</div>
          </>
        );
      }}</Loaded>
      {!user && <section className="card split"><div><h2>Check your own products</h2><p>Free account, no payment.</p></div><Link className="btn primary" to="/register">Get started</Link></section>}
      {open && <IngredientDialog ingredient={open} onClose={() => setOpen(null)} />}
    </>
  );
}
