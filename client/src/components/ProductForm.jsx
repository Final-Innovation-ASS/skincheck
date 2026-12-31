import { useState } from 'react';
import { api } from '../api.js';
import { PRODUCT_TYPES } from '../labels.js';
import { LabelPicture } from './icons.jsx';
import ProductIcon from './ProductIcon.jsx';
import { Choices, Field, useAction } from './ui.jsx';

const EXAMPLE = 'Water, Niacinamide, Glycerin, Salicylic Acid, Panthenol';

/** onSaved(id) after saving. onChecked(result) shows the breakdown without saving; leave it out to hide that button. */
export default function ProductForm({ product, onSaved, onChecked }) {
  const [form, setForm] = useState(product ?? { name: '', brand: '', type: 'serum', ingredient_text: '' });
  const [run, busy] = useAction();
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const save = (e) => {
    e.preventDefault();
    const { name, brand, type, ingredient_text } = form;
    run(async () => {
      const { id } = await api(product ? `/products/${product.id}` : '/products', { method: product ? 'PUT' : 'POST', body: { name, brand, type, ingredient_text } });
      await onSaved(id);
    }, product ? 'Product updated.' : 'Product saved.');
  };
  const check = () => run(async () => onChecked(await api('/ingredients/check', { method: 'POST', body: { ingredient_text: form.ingredient_text } })));

  return (
    <form className="stack" onSubmit={save}>
      <div className="grid two">
        <Field label="Product name"><input required maxLength={100} value={form.name} onChange={set('name')} placeholder="Enter product name" /></Field>
        <Field label="Brand (optional)"><input maxLength={100} value={form.brand} onChange={set('brand')} /></Field>
      </div>
      <Choices legend="Product type" name="product-type" options={PRODUCT_TYPES} value={form.type} onChange={(type) => setForm({ ...form, type })} className="tiles types" picture={(k) => <ProductIcon type={k} />} />
      <div className="paste">
      <Field label="Ingredient list" hint="Copy it from the back of the pack or the brand's website.">
        <textarea required rows={5} maxLength={6000} value={form.ingredient_text} onChange={set('ingredient_text')} placeholder="Paste ingredients here" />
      </Field>
        {!product && <LabelPicture />}
      </div>
      <div className="row">
        <button className="btn primary" disabled={busy}>{product ? 'Save changes' : 'Analyze & add product'}</button>
        {onChecked && <button type="button" className="btn" disabled={busy || !form.ingredient_text.trim()} onClick={check}>Check without saving</button>}
        {onChecked && !form.ingredient_text && <button type="button" className="link-btn" onClick={() => setForm({ ...form, ingredient_text: EXAMPLE })}>Try an example list</button>}
      </div>
    </form>
  );
}
