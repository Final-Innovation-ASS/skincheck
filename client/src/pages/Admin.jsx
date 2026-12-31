import { useState } from 'react';
import { CircleHelp, FlaskConical, ListChecks, LogIn, Plus, Users as Users2 } from 'lucide-react';
import { api, useLoad } from '../api.js';
import { useAuth } from '../auth.jsx';
import { CONCERNS, ROLES, formatDate, formatTime } from '../labels.js';
import { Choices, Dialog, Empty, Field, Loaded, Notice, PageHead, Tabs, Tag, useAction, useFeedback } from '../components/ui.jsx';

const TABS = {
  users: <><Users2 size={18} aria-hidden /> User accounts</>, ingredients: <><FlaskConical size={18} aria-hidden /> Ingredient database</>,
  unknown: <><CircleHelp size={18} aria-hidden /> Unrecognised names</>, rules: <><ListChecks size={18} aria-hidden /> Compatibility rules</>,
  signins: <><LogIn size={18} aria-hidden /> Admin sign-ins</>,
};

/** On a public website anyone can open the demo admin, so it can look at ingredients and rules but not change them. */
const useLocked = () => { const { user, demoAdminLimited } = useAuth(); return user.is_demo && demoAdminLimited; };

export default function Admin() {
  const locked = useLocked();
  const [tab, setTab] = useState('users');
  const [adding, setAdding] = useState(null);
  const stats = useLoad('/admin/stats');
  return (
    <div className="stack">
      <PageHead title="Admin dashboard" actions={!locked && <button className="btn primary" onClick={() => setAdding({})}><Plus size={16} aria-hidden /> Add ingredient</button>}></PageHead>
      {locked && <Notice>Anyone can open this shared demo admin, so it can only change demo accounts. Sign in with your own admin account to manage everything.</Notice>}
      {stats.data && <dl className="stats">
        <div><dt>Users</dt><dd>{stats.data.users}</dd></div><div><dt>Premium</dt><dd>{stats.data.premium}</dd></div>
        <div><dt>Saved products</dt><dd>{stats.data.products}</dd></div><div><dt>Reports</dt><dd>{stats.data.analyses}</dd></div>
        <div><dt>Ingredients</dt><dd>{stats.data.ingredients}</dd></div><div><dt>Sources to check</dt><dd>{stats.data.unchecked}</dd></div>
      </dl>}
      <Tabs label="Section" options={TABS} value={tab} onChange={setTab} />
      <div key={adding ? 'open' : 'closed'} className="stack">
        {tab === 'ingredients' && <IngredientList onChanged={stats.reload} />}
        {tab === 'unknown' && <Unknown onAdd={(name) => setAdding({ inci_name: name, common_name: name })} />}
        {tab === 'rules' && <Rules />}
        {tab === 'signins' && <SignIns />}
        {tab === 'users' && <Users onChanged={stats.reload} />}
      </div>
      {adding && <IngredientForm initial={adding} onClose={() => setAdding(null)} onSaved={stats.reload} />}
    </div>
  );
}

function IngredientList({ onChanged }) {
  const locked = useLocked();
  const state = useLoad('/ingredients');
  const [search, setSearch] = useState('');
  const [todo, setTodo] = useState(false);
  const [editing, setEditing] = useState(null);
  const [run, busy] = useAction();
  const { ask } = useFeedback();
  const refresh = () => Promise.all([state.reload(), onChanged()]);
  const remove = async (i) => {
    if (await ask({ title: `Delete ${i.common_name}?`, text: 'Saved products that contain it will show it as not recognised.', confirm: 'Delete ingredient' })) {
      run(async () => { await api(`/admin/ingredients/${i.id}`, { method: 'DELETE' }); await refresh(); }, 'Ingredient deleted.');
    }
  };
  const q = search.trim().toLowerCase();
  return (
    <>
      <div className="filters">
        <input type="search" aria-label="Search ingredients" placeholder="Search ingredients" value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="check"><input type="checkbox" checked={todo} onChange={(e) => setTodo(e.target.checked)} /> Only sources to check</label>
      </div>
      <Loaded state={state}>{({ ingredients }) => (
        <div className="scroll"><table>
          <thead><tr><th>Ingredient</th><th>Function</th><th>Active group</th><th>Source</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
          <tbody>{ingredients.filter((i) => (!todo || !i.source_checked) && (!q || [i.common_name, i.inci_name, ...i.aliases].some((n) => n.toLowerCase().includes(q)))).map((i) => (
            <tr key={i.id}>
              <th scope="row">{i.common_name}{i.inci_name !== i.common_name && <small>{i.inci_name}</small>}</th>
              <td>{i.functions.join(' / ')}</td><td>{i.active_group ?? '—'}</td>
              <td><Tag tone={i.source_checked ? 'good' : 'caution'}>{i.source_checked ? 'Checked' : 'To check'}</Tag></td>
              <td className="actions">{!locked && <><button className="btn small" onClick={() => setEditing(i)}>Edit</button><button className="btn small danger" disabled={busy} onClick={() => remove(i)}>Delete</button></>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}</Loaded>
      {editing && <IngredientForm initial={editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}

const split = (text) => text.split(',').map((s) => s.trim()).filter(Boolean);
function IngredientForm({ initial, onClose, onSaved }) {
  const [form, setForm] = useState({
    inci_name: '', common_name: '', description: '', active_group: '', precautions: '', source_name: '', source_url: '', source_checked: false,
    ...initial, concerns: initial.concerns ?? [], caution_for: initial.caution_for ?? [],
    aliases: (initial.aliases ?? []).join(', '), functions: (initial.functions ?? []).join(', '),
  });
  const [run, busy] = useAction();
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const input = (key, props) => <input value={form[key] ?? ''} onChange={set(key)} {...props} />;
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await api(initial.id ? `/admin/ingredients/${initial.id}` : '/admin/ingredients', { method: initial.id ? 'PUT' : 'POST', body: { ...form, aliases: split(form.aliases), functions: split(form.functions) } });
      await onSaved();
      onClose();
    }, 'Ingredient saved. Saved products were matched again.');
  };
  return (
    <Dialog title={initial.id ? 'Edit ingredient' : 'Add ingredient'} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <div className="grid two">
          <Field label="INCI name" hint="The official name on labels">{input('inci_name', { required: true, maxLength: 100 })}</Field>
          <Field label="Common name">{input('common_name', { required: true, maxLength: 100 })}</Field>
          <Field label="Other names" hint="Separate with commas">{input('aliases')}</Field>
          <Field label="Functions" hint="Separate with commas">{input('functions', { required: true })}</Field>
        </div>
        <Field label="Description"><textarea required rows={2} maxLength={500} value={form.description} onChange={set('description')} /></Field>
        <Field label="Active group (optional)" hint="Links it to the rules: aha, bha, pha, retinoid, benzoyl_peroxide. Leave empty for supporting ingredients.">{input('active_group', { maxLength: 40, list: 'groups' })}</Field>
        <datalist id="groups">{['aha', 'bha', 'pha', 'retinoid', 'benzoyl_peroxide', 'vitamin_c', 'niacinamide', 'fragrance', 'essential_oil'].map((g) => <option key={g} value={g} />)}</datalist>
        <Choices legend="May help with" name="concerns" multiple options={CONCERNS} value={form.concerns} onChange={(v) => setForm({ ...form, concerns: v })} className="pills" />
        <Choices legend="Needs care with" name="caution" multiple options={CONCERNS} value={form.caution_for} onChange={(v) => setForm({ ...form, caution_for: v })} className="pills" />
        <Field label="Precautions"><textarea rows={2} maxLength={500} value={form.precautions} onChange={set('precautions')} /></Field>
        <div className="grid two">
          <Field label="Source name">{input('source_name', { required: true, maxLength: 150 })}</Field>
          <Field label="Source link">{input('source_url', { required: true, type: 'url', placeholder: 'https://' })}</Field>
        </div>
        <label className="check"><input type="checkbox" checked={form.source_checked} onChange={(e) => setForm({ ...form, source_checked: e.target.checked })} /> I compared this entry with its source</label>
        <div className="row end"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy}>Save ingredient</button></div>
      </form>
    </Dialog>
  );
}

function Unknown({ onAdd }) {
  const locked = useLocked();
  const state = useLoad('/admin/unknown');
  return (
    <Loaded state={state}>{({ names }) => (!names.length ? <Empty title="Every name is recognised">New names appear here when users save products.</Empty> : (
      <>
        <p className="muted">Names from saved products that are not in the database, most common first.</p>
        <ul className="list">{names.map((n) => <li key={n.name}><div><b>{n.name}</b><small>In {n.products} {n.products === 1 ? 'product' : 'products'}</small></div>{!locked && <button className="btn small" onClick={() => onAdd(n.name)}>Add to database</button>}</li>)}</ul>
      </>
    ))}</Loaded>
  );
}

function Rules() {
  const locked = useLocked();
  const state = useLoad('/admin/rules');
  const [run, busy] = useAction();
  const toggle = (r) => run(async () => { await api(`/admin/rules/${r.id}`, { method: 'PATCH', body: { enabled: !r.enabled } }); await state.reload(); }, r.enabled ? 'Rule turned off.' : 'Rule turned on.');
  return (
    <Loaded state={state}>{({ rules }) => (
      <ul className="list">{rules.map((r) => (
        <li key={r.id} className={r.enabled ? '' : 'off'}>
          <div><b>{r.title}</b><small>IF {r.group_a}{r.group_b ? ` + ${r.group_b} in two products` : ' in any product'} THEN show {r.level === 'info' ? 'a note' : 'a caution'}</small><p>{r.explanation}</p><small>Source: <a href={r.source_url} target="_blank" rel="noreferrer">{r.source_name}</a></small></div>
          <label className="check"><input type="checkbox" checked={r.enabled} disabled={busy || locked} onChange={() => toggle(r)} /> On</label>
        </li>
      ))}</ul>
    )}</Loaded>
  );
}

const ENDED = { signed_out: 'Signed out', expired: 'Session expired', suspended: 'Account suspended', deleted: 'Account deleted', role_changed: 'Role changed' };
function duration(from, to) {
  const minutes = Math.round((new Date(to) - new Date(from)) / 60_000);
  return minutes < 1 ? 'Under 1 min' : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}
function SignIns() {
  const state = useLoad('/admin/sign-ins');
  return (
    <Loaded state={state}>{({ items }) => (!items.length ? <Empty title="No sign-ins yet">Each admin sign-in appears here.</Empty> : (
      <>
        <p className="muted">The latest 100, kept for 90 days. Only admins are recorded.</p>
        <div className="scroll"><table>
          <thead><tr><th>Admin</th><th>Signed in</th><th>Signed out</th><th>Time spent</th><th>How it ended</th></tr></thead>
          <tbody>{items.map((x) => (
            <tr key={x.id}>
              <th scope="row">{x.name}{x.is_demo && <Tag icon={false}>Demo</Tag>}<small>{x.email}</small></th>
              <td>{formatTime(x.signed_in_at)}</td><td>{x.ended_at ? formatTime(x.ended_at) : '—'}</td>
              <td>{x.ended_at ? duration(x.signed_in_at, x.ended_at) : '—'}</td>
              <td>{x.ended_at ? <Tag tone={x.end_reason === 'signed_out' ? 'neutral' : 'caution'} icon={false}>{ENDED[x.end_reason]}</Tag> : <Tag tone="good">Signed in now</Tag>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </>
    ))}</Loaded>
  );
}

function Users({ onChanged }) {
  const { user: me } = useAuth();
  const state = useLoad('/admin/users');
  const [run, busy] = useAction();
  const { ask } = useFeedback();
  const change = (u, work, message) => run(async () => { await work(); await Promise.all([state.reload(), onChanged()]); }, message);
  const patch = (u, body, message) => change(u, () => api(`/admin/users/${u.id}`, { method: 'PATCH', body }), message);
  const remove = async (u) => {
    if (await ask({ title: `Delete ${u.name}?`, text: 'This permanently deletes the account and all its data.', confirm: 'Delete account' })) change(u, () => api(`/admin/users/${u.id}`, { method: 'DELETE' }), 'Account deleted.');
  };
  return (
    <Loaded state={state}>{({ users }) => (
      <div className="scroll"><table>
        <thead><tr><th>User</th><th>Joined</th><th>Products</th><th>Role</th><th>Status</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
        <tbody>{users.map((u) => (
          <tr key={u.id}>
            <th scope="row">{u.name}{u.is_demo && <Tag icon={false}>Demo</Tag>}<small>{u.email}</small></th><td>{formatDate(u.created_at)}</td><td>{u.products}</td>
            <td>{u.id === me.id || !u.can_manage ? ROLES[u.role] : <select aria-label={`Role of ${u.name}`} disabled={busy} value={u.role} onChange={(e) => patch(u, { role: e.target.value }, `${u.name} is now ${ROLES[e.target.value]}.`)}>{['free', 'premium', 'admin'].map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}</select>}</td>
            <td><Tag tone={u.status === 'active' ? 'good' : 'alert'}>{u.status === 'active' ? 'Active' : 'Suspended'}</Tag></td>
            <td className="actions">{u.id === me.id ? <span className="muted">You</span> : !u.can_manage ? <span className="muted">Protected</span> : <>
              <button className="btn small" disabled={busy} onClick={() => patch(u, { status: u.status === 'active' ? 'suspended' : 'active' }, u.status === 'active' ? 'Account suspended.' : 'Account is active again.')}>{u.status === 'active' ? 'Suspend' : 'Activate'}</button>
              <button className="btn small danger" disabled={busy} onClick={() => remove(u)}>Delete</button></>}</td>
          </tr>
        ))}</tbody>
      </table></div>
    )}</Loaded>
  );
}
