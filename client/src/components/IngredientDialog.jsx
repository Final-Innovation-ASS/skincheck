import { CONCERNS } from '../labels.js';
import { ConcernList, FunctionList } from './icons.jsx';
import { Dialog } from './ui.jsx';

/** Everything we know about one ingredient. Opened from the library and from check results. */
export default function IngredientDialog({ ingredient: i, onClose }) {
  return (
    <Dialog title={i.common_name} onClose={onClose}>
      <p>{i.description}</p>
      <dl>
        <dt>What it does</dt><dd><FunctionList names={i.functions} /></dd>
        <dt>Often used for</dt><dd>{i.concerns.length ? <ConcernList names={i.concerns.filter((c) => CONCERNS[c])} /> : 'General formula support'}</dd>
        {i.caution_for.length > 0 && <><dt>Take care with</dt><dd><ConcernList names={i.caution_for} /></dd></>}
        {i.precautions && <><dt>Precautions</dt><dd>{i.precautions}</dd></>}
        <dt>Label name (INCI)</dt><dd>{i.inci_name}</dd>
        {i.aliases?.length > 0 && <><dt>Also called</dt><dd>{i.aliases.join(', ')}</dd></>}
        {i.source_url && <><dt>Reference</dt><dd><a href={i.source_url} target="_blank" rel="noreferrer">{i.source_name}</a>{!i.source_checked && <small>Our team has not checked this entry against the reference yet.</small>}</dd></>}
      </dl>
    </Dialog>
  );
}
