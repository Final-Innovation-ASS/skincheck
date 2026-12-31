import { useState } from 'react';
import { Link } from 'react-router';
import { ClipboardList, NotebookPen, Plus, Trash2 } from 'lucide-react';
import { api, useLoad } from '../api.js';
import { useAuth } from '../auth.jsx';
import { LEVELS, SEVERITIES, SYMPTOMS, formatDate, today } from '../labels.js';
import { SeverityIcon, SymptomIcon } from '../components/icons.jsx';
import { Choices, Dialog, Empty, Field, Loaded, Notice, PageHead, PremiumNote, Tabs, Tag, useAction, useFeedback } from '../components/ui.jsx';

export default function History() {
  const [tab, setTab] = useState('reports');
  return (
    <div className="stack">
      <PageHead title="History" />
      <Tabs label="Section" options={{ reports: <><ClipboardList size={18} aria-hidden /> Reports</>, diary: <><NotebookPen size={18} aria-hidden /> Skin diary</> }} value={tab} onChange={setTab} />
      {tab === 'reports' ? <Reports /> : <Diary />}
    </div>
  );
}

function Reports() {
  const { user } = useAuth();
  const state = useLoad('/analyses');
  const [run, busy] = useAction();
  const { ask } = useFeedback();
  const remove = async (id) => {
    if (await ask({ title: 'Delete this report?', text: 'You cannot undo this.', confirm: 'Delete report' })) {
      run(async () => { await api(`/analyses/${id}`, { method: 'DELETE' }); await state.reload(); }, 'Report deleted.');
    }
  };
  return (
    <Loaded state={state}>{({ items, total }) => (!items.length
      ? <Empty title="No reports yet" action={<Link className="btn primary" to="/checker">Check compatibility</Link>}>Each check you run is saved here.</Empty>
      : (
        <>
          <ul className="list">{items.map((x) => (
            <li key={x.id}>
              <Link to={`/history/${x.id}`}><b>{x.product_names.join(' + ')}</b><small>{formatDate(x.created_at)} · {x.findings} {x.findings === 1 ? 'note' : 'notes'}</small></Link>
              <Tag tone={LEVELS[x.level][1]}>{LEVELS[x.level][0]}</Tag>
              <button className="icon-btn" aria-label="Delete report" disabled={busy} onClick={() => remove(x.id)}><Trash2 size={18} /></button>
            </li>
          ))}</ul>
          {user.role === 'free' && <PremiumNote>Free accounts see the latest {user.limits.historyItems} reports{total > items.length ? `; you have ${total - items.length} older ones` : ''}. Premium keeps up to 200 open.</PremiumNote>}
        </>
      ))}</Loaded>
  );
}

function Diary() {
  const { user } = useAuth();
  const state = useLoad('/reactions');
  const products = useLoad('/products');
  const [adding, setAdding] = useState(false);
  const [run, busy] = useAction();
  const { ask } = useFeedback();
  const remove = async (id) => {
    if (await ask({ title: 'Delete this entry?', text: 'You cannot undo this.', confirm: 'Delete entry' })) {
      run(async () => { await api(`/reactions/${id}`, { method: 'DELETE' }); await state.reload(); }, 'Entry deleted.');
    }
  };
  return (
    <>
      <div><button className="btn primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden /> Report a reaction</button></div>
      <Loaded state={state}>{({ items, total, patterns }) => (
        <>
          {items.some((r) => r.severity === 'severe') && <Notice tone="alert" title="You reported a severe reaction">Stop using the product and see a dermatologist, especially if there is swelling, blistering or trouble breathing.</Notice>}
          {patterns.length > 0 && <Notice title="Found in more than one product you reported">{patterns.map((p) => `${p.name} (${p.products} products)`).join(', ')}. This is only a pattern, not proof of the cause. It may help to show it to a dermatologist.</Notice>}
          {!items.length ? <Empty title="No reactions recorded">{total ? 'You have older entries that are not shown here.' : 'If a product stings, dries or causes redness, write it down so you can spot patterns.'}</Empty> : (
            <ul className="list">{items.map((r) => (
              <li key={r.id}>
                <span className="symptoms">{r.symptoms.map((s) => <SymptomIcon key={s} name={s} size={40} />)}</span>
                <div className="grow"><b>{r.symptoms.map((s) => SYMPTOMS[s]).join(', ')}</b><small>{formatDate(r.occurred_on)}{r.product_name && ` · ${r.product_name}`}</small>{r.note && <p>{r.note}</p>}</div>
                <Tag tone={{ mild: 'neutral', moderate: 'caution', severe: 'alert' }[r.severity]}>{SEVERITIES[r.severity]}</Tag>
                <button className="icon-btn" aria-label="Delete entry" disabled={busy} onClick={() => remove(r.id)}><Trash2 size={18} /></button>
              </li>
            ))}</ul>
          )}
          {user.role === 'free' && <PremiumNote>Free accounts see the last {user.limits.diaryDays} days{total > items.length ? `; you have ${total - items.length} older entries` : ''}. Premium shows everything and looks for patterns.</PremiumNote>}
        </>
      )}</Loaded>
      {adding && <AddReaction products={products.data?.products ?? []} onClose={() => setAdding(false)} onAdded={state.reload} />}
    </>
  );
}

function AddReaction({ products, onClose, onAdded }) {
  const [form, setForm] = useState({ occurred_on: today(), product_id: '', severity: 'mild', symptoms: [], note: '' });
  const [run, busy] = useAction();
  const set = (key) => (value) => setForm({ ...form, [key]: value });
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await api('/reactions', { method: 'POST', body: { ...form, product_id: form.product_id || null } });
      await onAdded();
      onClose();
    }, 'Entry saved.');
  };
  return (
    <Dialog title="Report a reaction" onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <div className="grid two">
          <Field label="Date"><input type="date" required max={today()} value={form.occurred_on} onChange={(e) => set('occurred_on')(e.target.value)} /></Field>
          <Field label="Product you suspect"><select value={form.product_id} onChange={(e) => set('product_id')(e.target.value)}><option value="">Not sure</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        </div>
        <Choices legend="What did you notice?" name="symptoms" multiple options={SYMPTOMS} value={form.symptoms} onChange={set('symptoms')} className="tiles six" picture={(k) => <SymptomIcon name={k} size={44} />} />
        <Choices legend="How strong was it?" name="severity" options={SEVERITIES} value={form.severity} onChange={set('severity')} className="tiles three-up" picture={(k) => <SeverityIcon name={k} size={36} />} />
        <Field label="Notes (optional)"><textarea rows={3} maxLength={500} value={form.note} onChange={(e) => set('note')(e.target.value)} /></Field>
        <div className="row end"><button className="btn primary" disabled={busy || !form.symptoms.length}>Save entry</button></div>
      </form>
    </Dialog>
  );
}
