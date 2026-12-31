import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api, useLoad } from '../api.js';
import { PRODUCT_TYPES, formatDate } from '../labels.js';
import CheckTable from '../components/CheckTable.jsx';
import ProductForm from '../components/ProductForm.jsx';
import ProductIcon from '../components/ProductIcon.jsx';
import { Dialog, Loaded, Notice, PageHead, useAction, useFeedback } from '../components/ui.jsx';

export default function Product() {
  const { id } = useParams();
  const state = useLoad(`/products/${id}`);
  const [editing, setEditing] = useState(false);
  const [run, busy] = useAction();
  const { ask } = useFeedback();
  const navigate = useNavigate();
  const remove = async (name) => {
    if (!await ask({ title: `Delete ${name}?`, text: 'It will also be removed from your routine. Past reports stay in your history.', confirm: 'Delete product' })) return;
    if (await run(() => api(`/products/${id}`, { method: 'DELETE' }), 'Product deleted.')) navigate('/ingredients');
  };
  return (
    <Loaded state={state}>{({ product: p, results, hasProfile }) => (
      <div className="stack">
        <Link to="/ingredients">← My products</Link>
        <PageHead title={p.name} actions={<><button className="btn" onClick={() => setEditing(true)}>Edit</button><button className="btn danger" disabled={busy} onClick={() => remove(p.name)}>Delete</button></>}>
          {[p.brand, PRODUCT_TYPES[p.type], `added ${formatDate(p.created_at)}`].filter(Boolean).join(' · ')}
        </PageHead>
        <section className="card">
          <h2 className="with-icon"><ProductIcon type={p.type} /> What is inside</h2>
          <p className="muted">{p.known} of {p.total} ingredients recognised</p>
          {!hasProfile && <Notice action={<Link className="btn small" to="/profile/edit">Create profile</Link>}>Create a skin profile to see which ingredients suit you.</Notice>}
          <CheckTable results={results} />
        </section>
        <div><Link className="btn primary" to={`/checker?mode=compare&with=${id}`}>Compare with my other products</Link></div>
        {editing && <Dialog title="Edit product" onClose={() => setEditing(false)}><ProductForm product={p} onSaved={async () => { await state.reload(); setEditing(false); }} /></Dialog>}
      </div>
    )}</Loaded>
  );
}
