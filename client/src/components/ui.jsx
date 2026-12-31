import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Check, CircleHelp, Info, Lock, TriangleAlert, X } from 'lucide-react';

export function PageHead({ title, children, actions }) {
  useEffect(() => { document.title = `${title} · SkinCheck`; }, [title]);
  return (
    <header className="page-head">
      <div><h1>{title}</h1>{children && <p>{children}</p>}</div>
      {actions && <div className="row">{actions}</div>}
    </header>
  );
}

const ICONS = { good: Check, neutral: Info, caution: TriangleAlert, alert: TriangleAlert, unknown: CircleHelp };
export function Tag({ tone = 'neutral', icon = true, children }) {
  const Icon = ICONS[tone];
  return <span className={`tag ${tone}`}>{icon && <Icon size={14} aria-hidden />}{children}</span>;
}

export function Notice({ tone = 'neutral', title, children, action }) {
  const Icon = ICONS[tone];
  return (
    <div className={`notice ${tone}`} role={tone === 'alert' ? 'alert' : undefined}>
      <Icon size={20} aria-hidden />
      <div>{title && <strong>{title}</strong>}{children && <div>{children}</div>}</div>
      {action}
    </div>
  );
}

export function Empty({ title, children, action }) {
  return <div className="empty"><h3>{title}</h3><p>{children}</p>{action}</div>;
}

export function Loaded({ state, children }) {
  if (state.error && !state.data) {
    return <Notice tone="alert" title="This page could not load" action={<button className="btn small" onClick={state.reload}>Try again</button>}>{state.error.message}</Notice>;
  }
  if (!state.data) return <p className="muted" aria-busy="true">Loading…</p>;
  return children(state.data);
}

export function PremiumNote({ children }) {
  return (
    <div className="premium-note">
      <Lock size={18} aria-hidden /><p>{children}</p>
      <Link className="btn small" to="/premium">See Premium</Link>
    </div>
  );
}

export function Field({ label, hint, error, children }) {
  return (
    <label className="field">
      <span>{label}</span>{children}
      {hint && <small>{hint}</small>}
      {error && <small className="error" role="alert">{error}</small>}
    </label>
  );
}

/** Large selectable options. Real radio or checkbox inputs, so keyboards and screen readers work. */
export function Choices({ legend, name, options, value, onChange, multiple = false, className = '', picture }) {
  const isOn = (key) => (multiple ? value.includes(key) : value === key);
  const pick = (key) => onChange(multiple ? (isOn(key) ? value.filter((v) => v !== key) : [...value, key]) : key);
  return (
    <fieldset className={`choices ${className}`}>
      <legend>{legend}</legend>
      <div>
        {Object.entries(options).map(([key, label]) => (
          <label key={key} className={isOn(key) ? 'on' : ''}>
            <input type={multiple ? 'checkbox' : 'radio'} name={name} checked={isOn(key)} onChange={() => pick(key)} />
            {picture?.(key)}
            {Array.isArray(label) ? <span><b>{label[0]}</b><small>{label[1]}</small></span> : <span>{label}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Tabs({ label, options, value, onChange }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {Object.entries(options).map(([key, text]) => (
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>
      ))}
    </div>
  );
}

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="dialog-body">
        <header><h2>{title}</h2><button className="icon-btn" aria-label="Close" onClick={() => ref.current.close()}><X size={20} /></button></header>
        {children}
      </div>
    </dialog>
  );
}

// ---- Short messages and confirmations ----
const Feedback = createContext(null);
/** say(text): short message. ask({...}): resolves to true or false. */
export const useFeedback = () => useContext(Feedback);
export function FeedbackProvider({ children }) {
  const [message, setMessage] = useState(null);
  const [question, setQuestion] = useState(null);
  const say = (text, tone = 'good') => setMessage({ text, tone, id: Date.now() });
  const ask = (q) => new Promise((resolve) => setQuestion({ ...q, resolve }));
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(null), 5000);
    return () => clearTimeout(timer);
  }, [message]);
  const answer = (value) => { question.resolve(value); setQuestion(null); };
  return (
    <Feedback value={{ say, ask }}>
      {children}
      <div className="toast-area" role="status">{message && <div key={message.id} className={`toast ${message.tone}`}>{message.text}</div>}</div>
      {question && (
        <Dialog title={question.title} onClose={() => answer(false)}>
          <p>{question.text}</p>
          <div className="row end">
            <button className="btn" onClick={() => answer(false)}>Cancel</button>
            <button className="btn danger" onClick={() => answer(true)}>{question.confirm}</button>
          </div>
        </Dialog>
      )}
    </Feedback>
  );
}

/** Runs an action once at a time and shows its error. */
export function useAction() {
  const { say } = useFeedback();
  const [busy, setBusy] = useState(false);
  const run = async (work, success) => {
    if (busy) return undefined;
    setBusy(true);
    try {
      const result = await work();
      if (success) say(success);
      return result ?? true;
    } catch (e) {
      say(e.message, 'alert');
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return [run, busy];
}

export function SignInPrompt({ what }) {
  const { pathname } = useLocation();
  return (
    <Empty title="Sign in to continue" action={
      <div className="row center"><Link className="btn primary" to="/login" state={{ from: pathname }}>Sign in</Link><Link className="btn" to="/register" state={{ from: pathname }}>Create account</Link></div>}>
      {what}
    </Empty>
  );
}
