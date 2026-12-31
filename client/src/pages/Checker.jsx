import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { GitCompareArrows, PackagePlus, Plus } from 'lucide-react';
import { api, useLoad } from '../api.js';
import { useAuth } from '../auth.jsx';
import { PRODUCT_TYPES } from '../labels.js';
import AddProduct from '../components/AddProduct.jsx';
import ProductIcon from '../components/ProductIcon.jsx';
import Report from '../components/Report.jsx';
import { Empty, Loaded, PageHead, PremiumNote, useAction } from '../components/ui.jsx';

/** One page for both jobs: add a new product, or compare the saved ones. */
export default function Checker() {
  const { user } = useAuth();
  const state = useLoad('/products');
  const [params, setParams] = useSearchParams();
  return (
    <div className="stack">
      <PageHead title="Check compatibility">What would you like to do?</PageHead>
      <Loaded state={state}>{({ products }) => {
        const mode = params.get('mode') ?? (products.length < 2 ? 'add' : 'compare');
        const go = (next, extra) => setParams({ mode: next, ...extra });
        return (
          <>
            <div className="modes" role="group" aria-label="What would you like to do?">
              <button type="button" aria-pressed={mode === 'add'} onClick={() => go('add')}>
                <PackagePlus size={34} strokeWidth={1.600} aria-hidden /><span><b>Add a new product</b><small>Paste its ingredient list</small></span>
              </button>
              <button type="button" aria-pressed={mode !== 'add'} onClick={() => go('compare')}>
                <GitCompareArrows size={34} strokeWidth={1.600} aria-hidden /><span><b>Analyze compatibility</b><small>Compare your {products.length} saved products</small></span>
              </button>
            </div>
            {mode === 'add' ? <AddProduct user={user} count={products.length} onSaved={state.reload} onCompare={(id) => go('compare', { with: id })} />
              : products.length < 2
                ? <Empty title={products.length ? 'Add one more product' : 'Add two products first'} action={<button className="btn primary" onClick={() => go('add')}><Plus size={18} aria-hidden /> Add a new product</button>}>We compare products with each other, so we need at least two.</Empty>
                : <Picker products={products} first={params.get('with')} />}
          </>
        );
      }}</Loaded>
    </div>
  );
}

function Picker({ products, first }) {
  const { user } = useAuth();
  const max = user.limits.maxCompare;
  const [chosen, setChosen] = useState(() => (products.length <= max ? products.map((p) => p.id) : products.filter((p) => p.id === first).map((p) => p.id)));
  const [report, setReport] = useState(null);
  const [run, busy] = useAction();
  const top = useRef(null);
  useEffect(() => { if (report) top.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [report]);

  const toggle = (id) => { setReport(null); setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]); };
  const analyze = () => run(async () => setReport(await api('/analyses', { method: 'POST', body: { product_ids: chosen } })));
  const full = chosen.length >= max;
  return (
    <>
      <fieldset className="picker">
        <legend>Tap the products you use together ({chosen.length} of {Math.min(max, products.length)})</legend>
        <div className="grid three">{products.map((p) => {
          const on = chosen.includes(p.id);
          return (
            <label key={p.id} className={`pick ${on ? 'on' : ''}`}>
              <input type="checkbox" checked={on} disabled={busy || (!on && full)} onChange={() => toggle(p.id)} />
              <ProductIcon type={p.type} />
              <span><b>{p.name}</b><small>{p.actives.join(', ') || PRODUCT_TYPES[p.type]}</small></span>
            </label>
          );
        })}</div>
      </fieldset>
      {user.role === 'free' && products.length > max && <PremiumNote>Free accounts compare 3 products at a time. Premium compares up to 10.</PremiumNote>}
      <button className="btn primary wide" disabled={busy || chosen.length < 2} onClick={analyze}><GitCompareArrows size={18} aria-hidden /> {busy ? 'Analyzing…' : chosen.length < 2 ? 'Choose at least 2 products' : 'Analyze now'}</button>
      <div ref={top} aria-live="polite">{report && <Report result={report.result} />}</div>
    </>
  );
}
