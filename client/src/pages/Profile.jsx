import { useState } from 'react';
import { useNavigate } from 'react-router';
import { X } from 'lucide-react';
import { api, useLoad } from '../api.js';
import { CONCERNS, SKIN_TYPES } from '../labels.js';
import { useAuth } from '../auth.jsx';
import { ConcernIcon, SkinTypeIcon } from '../components/icons.jsx';
import { Choices, Loaded, PageHead, useAction } from '../components/ui.jsx';

export default function Profile() {
  const { user } = useAuth();
  const profile = useLoad('/profile');
  const library = useLoad('/ingredients');
  return (
    <div className="narrow stack">
      {user.has_profile
        ? <PageHead title="Edit skin profile">Your guide and every check update as soon as you save.</PageHead>
        : <PageHead title={`Welcome, ${user.name}. Let's start with your skin.`}>Three quick questions, about one minute.</PageHead>}
      <Loaded state={profile}>{({ profile: p }) => <Form initial={p} names={library.data?.ingredients.map((i) => i.common_name) ?? []} />}</Loaded>
    </div>
  );
}

function Form({ initial, names }) {
  const [type, setType] = useState(initial?.skin_type ?? null);
  const [concerns, setConcerns] = useState(initial?.concerns ?? []);
  const [irritants, setIrritants] = useState(initial?.irritants ?? []);
  const [draft, setDraft] = useState('');
  const [run, busy] = useAction();
  const navigate = useNavigate();
  const { user, refresh } = useAuth();

  const withDraft = () => [...new Set([...irritants, ...draft.split(',').map((s) => s.trim()).filter(Boolean)])];
  const addDraft = () => { setIrritants(withDraft()); setDraft(''); };
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      await api('/profile', { method: 'PUT', body: { skin_type: type, concerns, irritants: withDraft() } });
      await refresh();
      navigate('/profile');
    }, 'Skin profile saved.');
  };

  return (
    <form className="stack" onSubmit={save}>
      <section className="card">
        <Choices legend="1. What is your skin type?" name="type" options={SKIN_TYPES} value={type} onChange={setType} className="tiles" picture={(k) => <SkinTypeIcon name={k} size={84} />} />
        <p className="muted small">Not sure? Wash your face, wait two hours, then see how it feels.</p>
      </section>
      <section className="card">
        <Choices legend="2. What bothers you? Choose all that apply." name="concerns" multiple options={CONCERNS} value={concerns} onChange={setConcerns} className="tiles six" picture={(k) => <ConcernIcon name={k} size={64} />} />
      </section>
      <section className="card">
        <label className="field">
          <span>3. Has any ingredient irritated your skin before? (optional)</span>
          <span className="chip-input">
            {irritants.map((x) => <span className="chip" key={x}>{x}<button type="button" aria-label={`Remove ${x}`} onClick={() => setIrritants(irritants.filter((y) => y !== x))}><X size={14} /></button></span>)}
            <input list="ingredient-names" maxLength={200} value={draft} placeholder={irritants.length ? '' : 'e.g. Fragrance, AHA'}
              onChange={(e) => setDraft(e.target.value)} onBlur={addDraft}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addDraft(); } }} />
          </span>
          <small>Press Enter after each one. We will warn you when we see it.</small>
        </label>
        <datalist id="ingredient-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
      </section>
      <div className="row between">
        {user.has_profile ? <button type="button" className="btn" onClick={() => navigate('/profile')}>Cancel</button> : <span className="muted small">You can change this at any time.</span>}
        <button className="btn primary" disabled={busy || !type}>Save &amp; view guide</button>
      </div>
    </form>
  );
}
