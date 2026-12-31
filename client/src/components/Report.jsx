// Shows a compatibility report: used by the Checker and by History.
import { Link } from 'react-router';
import { Check, Moon, Sun } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { FREQUENCIES, LEVELS } from '../labels.js';
import ProductIcon from './ProductIcon.jsx';
import { AdviceIcon, LevelIcon } from './icons.jsx';
import { PremiumNote, Tag } from './ui.jsx';

// The first thing people read: one plain sentence, not a list of rules.
function headline({ findings }) {
  const main = findings[0];
  if (!main || main.level === 'info') return 'These products look fine together';
  if (main.title === 'Potential ingredient overlap') return main.message.split('. ')[0].replace(' was found in ', ' is in ');
  return main.title;
}

export default function Report({ result }) {
  const { user } = useAuth();
  const [label, tone] = LEVELS[result.level];
  const warnings = result.findings.filter((f) => f.level !== 'info');
  const notes = result.findings.filter((f) => f.level === 'info');
  return (
    <div className="stack report">
      <section className={`verdict ${tone}`}>
        <LevelIcon level={result.level} />
        <div><Tag tone={tone} icon={false}>{label}</Tag>
        <h2>{headline(result)}</h2>
        <p>{result.level === 'none'
          ? 'Our rules found no overlap or caution between these products. This is not a guarantee, so still patch test anything new.'
          : 'You do not have to stop using them. It depends on the formulas and how often you use them.'}</p></div>
      </section>

      {(result.suggestions.length > 0 || result.care.length > 0) && (
        <section className="card todo">
          <h2>What to do</h2>
          <ul>{[...result.suggestions, ...result.care].map((s) => <li key={s}><AdviceIcon text={s} /><span>{s}</span></li>)}</ul>
          {result.level !== 'none' && <div className="row"><Link className="btn primary" to="/routine">Adjust my routine</Link></div>}
        </section>
      )}

      {warnings.length > 0 && result.products[0]?.names && <Labels products={result.products} warnings={warnings} />}
      {warnings.length > 0 && <section className="stack"><h2>Why we say this</h2>{warnings.map((f, n) => <Finding key={n} f={f} open={n === 0} />)}</section>}
      {notes.length > 0 && <details className="more"><summary>Good to know ({notes.length})</summary><div className="stack">{notes.map((f, n) => <Finding key={n} f={f} />)}</div></details>}

      {result.unknown.length > 0 && (
        <section className="card">
          <h3>Names we did not recognise</h3>
          <p>We did not guess what these do, so they are not part of this result.</p>
          <ul>{result.unknown.map((u) => <li key={u.product}><b>{u.product}:</b> {u.names.join(', ')}</li>)}</ul>
        </section>
      )}
      {!result.hasProfile && <p className="muted">This report does not use a skin profile. <Link to="/profile/edit">Create yours</Link> to include your concerns and irritants.</p>}

      {result.detail ? <Detail result={result} /> : user.role === 'free' && (
        <PremiumNote>You are seeing every safety warning. Premium adds an ingredient-by-product table and a suggested weekly plan.</PremiumNote>
      )}
    </div>
  );
}

// The products as labels, with the ingredients behind the warnings highlighted.
function Labels({ products, warnings }) {
  const flagged = new Set(warnings.flatMap((f) => f.ingredients));
  return (
    <section className="stack">
      <h2>Where it is</h2>
      <div className="grid three">{products.map((p) => {
        const shown = p.names.filter((x, n) => flagged.has(x.name) || n < 5);
        return (
          <div className="label-card" key={p.id}>
            <ProductIcon type={p.type} />
            <span><b>{p.name}</b><small>{shown.map((x, n) => <span key={x.raw}>{flagged.has(x.name) ? <mark>{x.raw}</mark> : x.raw}{n < shown.length - 1 ? ', ' : ''}</span>)}{p.names.length > shown.length && `, and ${p.names.length - shown.length} more`}</small></span>
          </div>
        );
      })}</div>
    </section>
  );
}

// Tap to open. The title and ingredient are always visible.
function Finding({ f, open = false }) {
  return (
    <details className={`finding ${f.level}`} open={open}>
      <summary><h3>{f.title}</h3>{f.ingredients.map((x) => <mark key={x}>{x}</mark>)}</summary>
      <p>{f.message}</p>
      <p className="meta">
        <span>In {f.products.map((p) => p.name).join(', ')}</span>
      </p>
      {f.source && <p className="meta">Source: <a href={f.source.url} target="_blank" rel="noreferrer">{f.source.name}</a></p>}
    </details>
  );
}

function Detail({ result }) {
  const { matrix, plan } = result.detail;
  return (
    <>
      <section className="card">
        <h2>Active ingredients by product</h2>
        {matrix.length === 0 ? <p>No active ingredients were found in these products.</p> : (
          <div className="scroll">
            <table className="matrix">
              <thead><tr><th>Ingredient</th>{result.products.map((p) => <th key={p.id}>{p.name}</th>)}</tr></thead>
              <tbody>
                {matrix.map((row) => (
                  <tr key={row.name} className={row.strong && row.productIds.length > 1 ? 'repeat' : ''}>
                    <th scope="row">{row.name}<small>{row.functions.join(' / ')}</small></th>
                    {result.products.map((p) => <td key={p.id}>{row.productIds.includes(p.id) ? <Check size={22} strokeWidth={3} aria-label="Yes" /> : <span className="visually-hidden">No</span>}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="card">
        <h2>One way to use them</h2>
        <div className="grid two">
          {['morning', 'evening'].map((period) => (
            <div key={period}>
              <h3 className="with-icon">{period === 'morning' ? <><Sun size={20} aria-hidden /> Morning</> : <><Moon size={20} aria-hidden /> Evening</>}</h3>
              <ol>{plan.steps.filter((s) => s.period === period).map((s) => (
                <li key={s.productId}>{s.name}{s.frequency !== 'daily' && <small> · {FREQUENCIES[s.frequency]}</small>}</li>
              ))}</ol>
              {!plan.steps.some((s) => s.period === period) && <p className="muted">Nothing from these products.</p>}
            </div>
          ))}
        </div>
        {plan.setAside.length > 0 && <><h3>Consider pausing</h3><ul>{plan.setAside.map((s) => <li key={s.productId}><b>{s.name}:</b> {s.reason}</li>)}</ul></>}
      </section>
    </>
  );
}
