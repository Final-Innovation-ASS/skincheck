// "Add a new product" on the Checker page: paste a list, see the result, save it.
import { useState } from 'react';
import { Link } from 'react-router';
import { CircleCheck, GitCompareArrows, Plus } from 'lucide-react';
import { useLoad } from '../api.js';
import CheckTable from './CheckTable.jsx';
import ProductForm from './ProductForm.jsx';
import ProductIcon from './ProductIcon.jsx';
import { Loaded, PremiumNote } from './ui.jsx';

export default function AddProduct({ user, count, onSaved, onCompare }) {
  const [result, setResult] = useState(null);   // checked without saving
  const [savedId, setSavedId] = useState(null);
  if (savedId) return <Saved id={savedId} count={count} onAnother={() => setSavedId(null)} onCompare={() => onCompare(savedId)} />;
  if (count >= user.limits.maxProducts) {
    return user.role === 'free'
      ? <PremiumNote>You have saved {count} products, the most for a free account. Premium saves up to 50.</PremiumNote>
      : <p>You have saved {count} products, the most for your plan. <Link to="/ingredients">Delete one</Link> to add another.</p>;
  }
  return (
    <>
      <section className="card">
        <ProductForm onChecked={setResult} onSaved={(id) => { setResult(null); setSavedId(id); onSaved(); }} />
      </section>
      {result && <section className="card"><h2>Result (not saved)</h2><CheckTable results={result.results} /></section>}
    </>
  );
}

function Saved({ id, count, onAnother, onCompare }) {
  const state = useLoad(`/products/${id}`);
  return (
    <Loaded state={state}>{({ product, results }) => (
      <>
        <section className="saved good">
          <ProductIcon type={product.type} />
          <div><h2>{product.name} is saved</h2><p className="with-icon"><CircleCheck size={18} aria-hidden /> {count} {count === 1 ? 'product' : 'products'} in your list</p></div>
          <div className="row">
            {count > 1 && <button className="btn primary" onClick={onCompare}><GitCompareArrows size={18} aria-hidden /> Analyze compatibility</button>}
            <button className={`btn ${count > 1 ? '' : 'primary'}`} onClick={onAnother}><Plus size={18} aria-hidden /> Add another product</button>
          </div>
        </section>
        <section className="card"><h2>What is inside</h2><CheckTable results={results} /></section>
      </>
    )}</Loaded>
  );
}
