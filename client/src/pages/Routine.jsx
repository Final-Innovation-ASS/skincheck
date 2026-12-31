import { useState } from 'react';
import { ArrowDown, ArrowUp, Moon, Plus, Sun, Trash2 } from 'lucide-react';
import { api, useLoad } from '../api.js';
import { useAuth } from '../auth.jsx';
import { DAYS, FREQUENCIES, PRODUCT_TYPES } from '../labels.js';
import ProductIcon from '../components/ProductIcon.jsx';
import { Dialog, Field, Loaded, Notice, PageHead, PremiumNote, useAction } from '../components/ui.jsx';

const PERIODS = { morning: ['Morning routine', Sun], evening: ['Evening routine', Moon] };
const timingText = (s) => (s.frequency === 'days' ? s.days.map((d) => DAYS[d]).join(', ') : FREQUENCIES[s.frequency]);

export default function Routine() {
  const { user } = useAuth();
  const state = useLoad('/routine');
  const products = useLoad('/products');
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState(null);   // 'add' | 'plan'
  const [run, busy] = useAction();
  const premium = user.limits.weeklyPlanner;
  const change = (work, message) => run(async () => { await work(); await state.reload(); }, message);

  const move = (steps, at, by) => {
    const ids = steps.map((s) => s.id);
    [ids[at], ids[at + by]] = [ids[at + by], ids[at]];
    change(() => api('/routine/order', { method: 'PUT', body: { period: steps[0].period, ids } }));
  };

  return (
    <div className="stack">
      <PageHead title="My skincare routine" actions={<>
        <button className="btn primary" onClick={() => setDialog('add')}><Plus size={16} aria-hidden /> Add step</button>
        <button className="btn" aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit routine'}</button>
        {premium && <button className="btn" onClick={() => setDialog('plan')}>Build from my products</button>}
      </>}></PageHead>

      <Loaded state={state}>{({ steps, notes }) => {
        const color = productColors(steps);
        return (
        <>
          <div className="grid two">
            {Object.entries(PERIODS).map(([period, [title, Icon]]) => {
              const list = steps.filter((s) => s.period === period);
              return (
                <section className="card" key={period}>
                  <h2 className="with-icon"><span className={`fn-icon ${period === 'morning' ? 'butter' : 'night'}`}><Icon size={24} aria-hidden /></span> {title}</h2>
                  {!list.length && <p className="muted">No steps yet.</p>}
                  <ol className="routine">{list.map((s, n) => (
                    <li key={s.id} className={notes.some((x) => x.level !== 'info' && x.products.some((p) => p.id === s.id)) ? 'flagged' : ''}>
                      <span className="num">{n + 1}</span><ProductIcon type={s.type} color={premium ? color(s) : undefined} />
                      <span className="what"><b>{s.name}</b><small>{PRODUCT_TYPES[s.type]}</small></span>
                      {editing ? (
                        <span className="tools">
                          <button className="icon-btn" aria-label={`Move ${s.name} up`} disabled={busy || n === 0} onClick={() => move(list, n, -1)}><ArrowUp size={18} /></button>
                          <button className="icon-btn" aria-label={`Move ${s.name} down`} disabled={busy || n === list.length - 1} onClick={() => move(list, n, 1)}><ArrowDown size={18} /></button>
                          <button className="icon-btn" aria-label={`Remove ${s.name}`} disabled={busy} onClick={() => change(() => api(`/routine/steps/${s.id}`, { method: 'DELETE' }), 'Step removed.')}><Trash2 size={18} /></button>
                        </span>
                      ) : s.frequency !== 'daily' && <span className="when">{timingText(s)}</span>}
                      {editing && <Timing value={s} premium={premium} disabled={busy} label={`How often to use ${s.name}`}
                        onChange={(t) => change(() => api(`/routine/steps/${s.id}`, { method: 'PATCH', body: t }))} />}
                    </li>
                  ))}</ol>
                </section>
              );
            })}
          </div>
          {notes.map((n, i) => (
            <Notice key={i} tone={n.level === 'info' ? 'neutral' : n.level} title={n.title}>
              {n.message}{n.suggestions.length > 0 && <> {n.suggestions.join(' ')}</>}{n.kind === 'pair' && <> Tip: use one on A days and the other on B days.</>}
            </Notice>
          ))}
          {steps.length > 0 && !notes.length && <Notice tone="good" title="No known conflicts in this routine">Keep watching how your skin feels, and add new products one at a time.</Notice>}
          {premium ? <Week steps={steps} color={color} /> : <PremiumNote>Premium adds a weekly calendar, exact weekdays and a routine built from your products.</PremiumNote>}
        </>
        );
      }}</Loaded>

      {dialog === 'add' && <AddStep premium={premium} products={products.data?.products ?? []} onClose={() => setDialog(null)} onAdded={state.reload} />}
      {dialog === 'plan' && <Plan hasSteps={state.data?.steps.length > 0} onClose={() => setDialog(null)} onApplied={state.reload} />}
    </div>
  );
}

function Timing({ value, premium, onChange, label, disabled }) {
  const pick = (frequency) => onChange({ frequency, days: frequency === 'days' ? (value.days.length ? value.days : [0]) : [] });
  const toggle = (d) => {
    const days = value.days.includes(d) ? value.days.filter((x) => x !== d) : [...value.days, d];
    if (days.length) onChange({ frequency: 'days', days });
  };
  return (
    <span className="timing">
      <select aria-label={label} disabled={disabled} value={value.frequency} onChange={(e) => pick(e.target.value)}>
        {Object.entries(FREQUENCIES).map(([k, v]) => <option key={k} value={k} disabled={k === 'days' && !premium}>{v}{k === 'days' && !premium ? ' (Premium)' : ''}</option>)}
      </select>
      {value.frequency === 'days' && <span className="day-picks" role="group" aria-label="Weekdays">{DAYS.map((d, n) => <button type="button" key={d} disabled={disabled} aria-pressed={value.days.includes(n)} onClick={() => toggle(n)}>{d}</button>)}</span>}
    </span>
  );
}

function AddStep({ products, premium, onClose, onAdded }) {
  const [form, setForm] = useState({ period: 'morning', product_id: products[0]?.id ?? '', custom_name: '', step_type: 'cleanser', frequency: 'daily', days: [] });
  const [run, busy] = useAction();
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const save = (e) => {
    e.preventDefault();
    const { product_id, custom_name, step_type, ...rest } = form;
    run(async () => {
      await api('/routine/steps', { method: 'POST', body: product_id ? { ...rest, product_id } : { ...rest, custom_name, step_type } });
      await onAdded();
      onClose();
    }, 'Step added.');
  };
  return (
    <Dialog title="Add a step" onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <Field label="When"><select value={form.period} onChange={set('period')}><option value="morning">Morning</option><option value="evening">Evening</option></select></Field>
        <Field label="Product"><select value={form.product_id} onChange={set('product_id')}>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}<option value="">Something else…</option>
        </select></Field>
        {!form.product_id && (
          <div className="grid two">
            <Field label="Step name" hint="Without an ingredient list we cannot check this step."><input required maxLength={100} value={form.custom_name} onChange={set('custom_name')} /></Field>
            <Field label="Type"><select value={form.step_type} onChange={set('step_type')}>{Object.entries(PRODUCT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          </div>
        )}
        <div className="field"><span>How often</span><Timing label="How often" premium={premium} value={form} onChange={(t) => setForm({ ...form, ...t })} /></div>
        <div className="row end"><button className="btn primary" disabled={busy}>Add step</button></div>
      </form>
    </Dialog>
  );
}

function Plan({ hasSteps, onClose, onApplied }) {
  const state = useLoad('/routine/plan');
  const [run, busy] = useAction();
  const apply = () => run(async () => { await api('/routine/plan', { method: 'POST' }); await onApplied(); onClose(); }, 'Your new routine is ready.');
  return (
    <Dialog title="A routine from your products" onClose={onClose}>
      <Loaded state={state}>{(plan) => (
        <div className="stack">
          <div className="grid two">{Object.entries(PERIODS).map(([period, [title]]) => (
            <div key={period}><h3>{title}</h3><ol>{plan.steps.filter((s) => s.period === period).map((s) => <li key={s.productId}>{s.name}{s.frequency !== 'daily' && <small> · {FREQUENCIES[s.frequency]}</small>}</li>)}</ol></div>
          ))}</div>
          {plan.setAside.length > 0 && <div><h3>Not included</h3><ul>{plan.setAside.map((s) => <li key={s.productId}><b>{s.name}:</b> {s.reason}</li>)}</ul></div>}
          {plan.missing.length > 0 && <p>You have no saved {plan.missing.join(' or ')}. Consider adding one.</p>}
          {hasSteps && <Notice tone="caution">This replaces your current routine.</Notice>}
          <div className="row end"><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !plan.steps.length} onClick={apply}>Use this routine</button></div>
        </div>
      )}</Loaded>
    </Dialog>
  );
}

// ---- Weekly calendar ----
// One colour for each product. The same product has the same colour in the morning, the evening and the lists above.
const COLORS = ['#CFE6D2', '#F2C6BE', '#CCDFF0', '#F7DDA6', '#DCD2EC', '#BFE1DD', '#F6CBA8', '#DFE3B0', '#EACBDD', '#DCCDBB'];
const productKey = (s) => s.product_id ?? s.name;
function productColors(steps) {
  const keys = [...new Set(steps.map(productKey))];
  return (s) => COLORS[keys.indexOf(productKey(s)) % COLORS.length];
}

// A days: Mon, Wed, Fri. B days: Tue, Thu, Sat. Sunday is a rest day from alternating products.
const dayLetter = (d) => (d === 6 ? null : d % 2 ? 'B' : 'A');
const LETTERS = { alternate_a: 'A', alternate_b: 'B' };
const onDay = (s, d) => ({ daily: true, alternate_a: dayLetter(d) === 'A', alternate_b: dayLetter(d) === 'B', days: s.days.includes(d) }[s.frequency]);

function Week({ steps, color }) {
  const planned = steps.filter((s) => s.frequency !== 'few');
  const flexible = steps.filter((s) => s.frequency === 'few');
  if (!steps.length) return null;
  const letters = planned.some((s) => LETTERS[s.frequency]);
  return (
    <section className="card">
      <h2>Your week</h2>
      <ul className="week-key">
        <li><span className="box" />Every day</li>
        {letters && <><li><span className="box part"><em>A</em></span>Mon, Wed, Fri</li><li><span className="box part"><em>B</em></span>Tue, Thu, Sat</li></>}
        {planned.some((s) => s.frequency === 'days') && <li><span className="box part" />Days you chose</li>}
      </ul>
      <div className="scroll"><table className="week">
        <thead><tr><th>Product</th>{DAYS.map((d, n) => <th key={d}>{d}{letters && dayLetter(n) && <em aria-hidden>{dayLetter(n)}</em>}</th>)}</tr></thead>
        {Object.entries(PERIODS).map(([period, [, Icon]]) => {
          const rows = planned.filter((s) => s.period === period);
          return rows.length > 0 && (
            <tbody key={period}>
              <tr className="period"><th colSpan={8} scope="rowgroup"><Icon size={18} aria-hidden /> {period === 'morning' ? 'Morning' : 'Evening'}</th></tr>
              {rows.map((s) => (
                <tr key={s.id}>
                  <th scope="row">{s.name}</th>
                  {DAYS.map((d, n) => (
                    <td key={d}>{onDay(s, n)
                      ? <span className={`box ${s.frequency === 'daily' ? '' : 'part'}`} style={{ background: color(s) }} title={`${d}: ${s.name}`}><ProductIcon type={s.type} color="none" />{LETTERS[s.frequency] && <em aria-hidden>{LETTERS[s.frequency]}</em>}<span className="visually-hidden">Yes</span></span>
                      : <span className="visually-hidden">No</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          );
        })}
      </table></div>
      {flexible.length > 0 && <p className="muted small">Any 2–3 days you like: {flexible.map((s) => s.name).join(', ')}.</p>}
    </section>
  );
}
