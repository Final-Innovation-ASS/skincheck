import { useState } from 'react';
import { FunctionList } from './icons.jsx';
import IngredientDialog from './IngredientDialog.jsx';
import { Tag } from './ui.jsx';

const SUMMARY = [['alert', 'to avoid'], ['caution', 'to use with care'], ['good', 'good for you'], ['unknown', 'not recognised']];

/** The important ingredients first. Everyday ones with nothing to say stay behind a button. */
export default function CheckTable({ results }) {
  const everyday = results.filter((r) => r.status === 'neutral');
  const important = SUMMARY.flatMap(([status]) => results.filter((r) => r.status === status));
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(null);
  const rows = all || !important.length ? [...important, ...everyday] : important;
  return (
    <>
      <div className="row counts">{SUMMARY.map(([status, text]) => {
        const n = results.filter((r) => r.status === status).length;
        return n > 0 && <Tag key={status} tone={status}><b>{n}</b> {text}</Tag>;
      })}</div>
      <div className="scroll">
        <table className="check-table">
          <thead><tr><th>Ingredient</th><th>For you</th><th>What it does</th></tr></thead>
          <tbody>
            {rows.map((r, n) => (
              <tr key={n}>
                <th scope="row">
                  {r.ingredient ? <button type="button" className="name-btn" title="Read more" onClick={() => setOpen(r.ingredient)}>{r.raw}</button> : r.raw}
                  {r.ingredient && r.ingredient.common_name.toLowerCase() !== r.raw.toLowerCase() && <small>{r.ingredient.common_name}</small>}
                </th>
                <td><Tag tone={r.status}>{r.label}</Tag><small>{r.reason}</small></td>
                <td>{r.ingredient ? <FunctionList names={r.ingredient.functions} /> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {important.length > 0 && everyday.length > 0 && (
        <div><button type="button" className="link-btn" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Hide everyday ingredients' : `Show ${everyday.length} everyday ${everyday.length === 1 ? 'ingredient' : 'ingredients'} with no known concern`}</button></div>
      )}
      {open && <IngredientDialog ingredient={open} onClose={() => setOpen(null)} />}
    </>
  );
}
