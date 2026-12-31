// Routine planner: checks a saved routine, and (Premium) suggests a weekly plan.
import { analyse } from './compatibility.js';
import { inGroup, irritantMatcher } from './profile.js';

export const PRODUCT_TYPES = ['cleanser', 'toner', 'serum', 'treatment', 'mask', 'moisturizer', 'sunscreen', 'other'];
const ORDER = { cleanser: 0, toner: 1, serum: 2, treatment: 3, mask: 4, other: 5, moisturizer: 6, sunscreen: 7 };
export const typeOrder = (type) => ORDER[type] ?? 5;

// 0 = Monday. "A" days are Mon, Wed, Fri and "B" days are Tue, Thu, Sat (the client calendar shows the same days).
// "2-3 times a week" could be any day, so it counts as every day.
const daysOf = (s) => ({ alternate_a: [0, 2, 4], alternate_b: [1, 3, 5], days: s.days }[s.frequency] ?? [0, 1, 2, 3, 4, 5, 6]);
const sameDay = (s, t) => daysOf(s).some((d) => daysOf(t).includes(d));

/** steps: [{ id, name, period, type, frequency, days, items }] */
export function checkRoutine(steps, context) {
  const report = analyse(steps, {
    ...context,
    noun: 'step',
    // The same kind of active twice in one day counts, even morning + evening.
    // Two different actives only count when they are in the same part of the day.
    together: (s, t, sameRule) => sameDay(s, t) && (sameRule || s.period === t.period),
  });
  const notes = report.findings.filter((f) => f.kind === 'irritant' || f.kind === 'pair');

  const add = (title, message, involved = []) => notes.push({
    level: 'info', title, message, ingredients: [], suggestions: [], source: null,
    products: involved.map(({ id, name }) => ({ id, name })),
  });
  const morning = steps.filter((s) => s.period === 'morning');
  const hasSunscreen = morning.some((s) => s.type === 'sunscreen');
  const sunSensitive = steps.filter((s) => s.items.some((x) => inGroup(x.ingredient, 'aha') || inGroup(x.ingredient, 'retinoid')));
  if (sunSensitive.length && !hasSunscreen) {
    add('Add a morning sunscreen', 'Your routine has an AHA or a retinoid, which can make skin more sensitive to the sun.', sunSensitive);
  } else if (morning.length && !hasSunscreen) {
    add('No sunscreen in the morning', 'Consider finishing your morning routine with a broad-spectrum sunscreen.');
  }
  const morningRetinoid = morning.filter((s) => s.items.some((x) => inGroup(x.ingredient, 'retinoid')));
  if (morningRetinoid.length) add('Retinoid in the morning', 'Retinoids are usually applied in the evening.', morningRetinoid);
  const eveningSunscreen = steps.filter((s) => s.period === 'evening' && s.type === 'sunscreen');
  if (eveningSunscreen.length) add('Sunscreen in the evening', 'You only need sunscreen during the day.', eveningSunscreen);
  return notes;
}

/** Premium: a suggested plan. Products we would pause go in `setAside`, always with the reason. */
export function planRoutine(products, { profile, nameMap }) {
  const findIrritant = irritantMatcher(profile?.irritants, nameMap);
  const has = (p, group) => p.items.some((x) => inGroup(x.ingredient, group));
  const steps = [];
  const setAside = [];
  const put = (p, period, frequency = 'daily') => steps.push({ productId: p.id, name: p.name, type: p.type, period, frequency });
  const pause = (p, reason) => setAside.push({ productId: p.id, name: p.name, reason });
  const used = {};

  const sorted = [...products].sort((a, b) => typeOrder(a.type) - typeOrder(b.type));
  // Leave-on products get the active slots first, before cleansers.
  const actives = [...sorted].sort((a, b) => (a.type === 'cleanser') - (b.type === 'cleanser'));
  for (const p of actives) {
    if (p.items.some(findIrritant)) { pause(p, 'It contains something on your irritant list.'); continue; }
    const exfoliant = has(p, 'exfoliant');
    const retinoid = has(p, 'retinoid');
    const bpo = has(p, 'benzoyl_peroxide');
    if ([exfoliant, retinoid, bpo].filter(Boolean).length > 1) {
      if (used.exfoliant || used.retinoid || used.bpo) { pause(p, 'It combines several strong actives, and your plan already has one.'); continue; }
      used.exfoliant = used.retinoid = used.bpo = p;
      put(p, 'evening', 'alternate_a');
    } else if (exfoliant) {
      if (used.exfoliant) { pause(p, `${used.exfoliant.name} already exfoliates in this plan.`); continue; }
      used.exfoliant = p; put(p, 'evening', 'alternate_a');
    } else if (retinoid) {
      if (used.retinoid) { pause(p, `${used.retinoid.name} already covers a retinoid in this plan.`); continue; }
      used.retinoid = p; put(p, 'evening', 'alternate_b');
    } else if (bpo) {
      if (used.bpo) { pause(p, `${used.bpo.name} already covers benzoyl peroxide in this plan.`); continue; }
      used.bpo = p; put(p, 'morning', 'daily');
    } else if (p.type === 'sunscreen') put(p, 'morning');
    else if (has(p, 'vitamin_c')) put(p, 'morning');
    else if (p.type === 'mask') put(p, 'evening', 'few');
    else { put(p, 'morning'); put(p, 'evening'); }
  }
  steps.sort((a, b) => typeOrder(a.type) - typeOrder(b.type));
  const missing = ['cleanser', 'moisturizer', 'sunscreen'].filter((t) => !steps.some((s) => s.type === t));
  return { steps, setAside, missing };
}
