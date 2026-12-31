// Compatibility Checker: the heart of SkinCheck. It compares the ingredient lists of several products.
// It never says products "cannot" be used together, because labels do not tell us the strength of each ingredient.
import { inGroup, irritantMatcher, isStrong, traits } from './profile.js';

const unique = (list) => [...new Set(list)];
const joinNames = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const LEVELS = ['alert', 'caution', 'info'];

/**
 * products: [{ id, name, items: [{ raw, ingredient }] }]
 * together(p, q, sameRule): could these two be used close together? The routine planner passes its own version.
 */
export function analyse(products, { rules, profile, nameMap, together = () => true, noun = 'product' }) {
  const findings = [];
  const withGroup = (group) => products.filter((p) => p.items.some((x) => inGroup(x.ingredient, group)));
  const namesIn = (list, group) => unique(list.flatMap((p) => p.items.filter((x) => inGroup(x.ingredient, group)).map((x) => x.ingredient.common_name)));
  const add = (kind, level, title, message, involved, ingredients, extra = {}) => findings.push({
    kind, level, title, message, ingredients,
    products: involved.map(({ id, name }) => ({ id, name })),
    suggestions: extra.suggestions ?? [], source: extra.source ?? null,
  });
  const countText = (n) => (n === products.length ? `${n === 2 ? 'both' : `all ${n}`} ${noun}s` : `${n} ${noun}s`);

  // 1. Anything the user told us irritated them before.
  const findIrritant = irritantMatcher(profile?.irritants, nameMap);
  const irritating = products
    .map((p) => ({ p, hits: p.items.filter(findIrritant).map((x) => x.ingredient?.common_name ?? x.raw) }))
    .filter((x) => x.hits.length);
  if (irritating.length) {
    const names = unique(irritating.flatMap((x) => x.hits));
    add('irritant', 'alert', 'Contains something on your irritant list',
      irritating.map((x) => `${x.p.name} contains ${joinNames(x.hits)}`).join('. ') + '.',
      irritating.map((x) => x.p), names,
      { suggestions: ['Consider leaving these products out, or ask a pharmacist or dermatologist first.'] });
  }

  // 2. Rules from the database.
  for (const rule of rules) {
    const source = { name: rule.source_name, url: rule.source_url };
    const extra = { suggestions: rule.suggestions, source };
    const a = withGroup(rule.group_a);
    if (!rule.group_b) {
      if (a.length) add('presence', rule.level, rule.title, rule.explanation, a, namesIn(a, rule.group_a), extra);
    } else if (rule.group_a === rule.group_b) {
      const overlap = a.filter((p) => a.some((q) => q !== p && together(p, q, true)));
      if (overlap.length < 2) continue;
      const names = namesIn(overlap, rule.group_a);
      const found = names.length === 1
        ? `${names[0]} was found in ${countText(overlap.length)}.`
        : `${overlap.map((p) => `${p.name} has ${joinNames(namesIn([p], rule.group_a))}`).join('. ')}.`;
      add('pair', rule.level, names.length === 1 ? 'Potential ingredient overlap' : rule.title, `${found} ${rule.explanation}`, overlap, names, extra);
    } else {
      const b = withGroup(rule.group_b);
      const pairs = a.flatMap((p) => b.filter((q) => q !== p && together(p, q, false)).map((q) => [p, q]));
      if (!pairs.length) continue;
      const involved = products.filter((p) => pairs.flat().includes(p));
      add('pair', rule.level, rule.title, rule.explanation, involved,
        unique([...namesIn(pairs.map((x) => x[0]), rule.group_a), ...namesIn(pairs.map((x) => x[1]), rule.group_b)]), extra);
    }
  }

  // 3. The same gentle active more than once: not a safety problem, but maybe an unnecessary purchase.
  const gentle = new Map();
  for (const p of products) {
    for (const { ingredient } of p.items) {
      if (ingredient?.active_group && !isStrong(ingredient) && !['fragrance', 'sulfate', 'drying_alcohol'].includes(ingredient.active_group)) {
        if (!gentle.has(ingredient.id)) gentle.set(ingredient.id, { name: ingredient.common_name, in: new Set() });
        gentle.get(ingredient.id).in.add(p);
      }
    }
  }
  for (const { name, in: found } of gentle.values()) {
    if (found.size > 1 && noun === 'product') {
      add('duplicate', 'info', `${name} appears more than once`, `${name} is in ${countText(found.size)}. This is usually well tolerated, but you may not need every product.`,
        [...found], [name], { suggestions: ['Before buying another product, check whether you already have this ingredient.'] });
    }
  }

  // 4. Skin that needs extra care.
  const mine = traits(profile);
  const strong = products.filter((p) => p.items.some((x) => isStrong(x.ingredient)));
  if (strong.length && (mine.has('sensitivity') || mine.has('dryness'))) {
    add('skin', 'caution', 'Extra care for your skin',
      `Your profile includes ${mine.has('sensitivity') ? 'sensitivity' : 'dryness'}, and ${strong.length === 1 ? `1 ${noun} contains` : `${strong.length} ${noun}s contain`} a strong active.`,
      strong, unique(strong.flatMap((p) => p.items.filter((x) => isStrong(x.ingredient)).map((x) => x.ingredient.common_name))),
      { suggestions: ['Patch test first, and introduce one new product at a time.'] });
  }

  findings.sort((x, y) => LEVELS.indexOf(x.level) - LEVELS.indexOf(y.level));
  const level = findings.find((f) => f.level !== 'info')?.level ?? 'none';
  const care = [];
  if (level !== 'none') {
    const hasBarrier = products.some((p) => p.items.some((x) => x.ingredient?.functions.includes('Barrier support')));
    care.push(hasBarrier ? 'Keep using your barrier-supporting product.' : 'Add a simple, hydrating moisturizer.');
    care.push('Watch for redness, stinging or dryness, and stop if your skin reacts.');
  }

  return {
    level, findings, care,
    suggestions: unique(findings.flatMap((f) => f.suggestions)),
    products: products.map((p) => ({
      id: p.id, name: p.name, type: p.type,
      names: p.items.map((x) => ({ raw: x.raw, name: x.ingredient?.common_name ?? x.raw })),
      known: p.items.filter((x) => x.ingredient).length, total: p.items.length,
    })),
    unknown: products.map((p) => ({ product: p.name, names: p.items.filter((x) => !x.ingredient).map((x) => x.raw) })).filter((x) => x.names.length),
  };
}

/** Premium: which active is in which product. */
export function activeMatrix(products) {
  const rows = new Map();
  for (const p of products) {
    for (const { ingredient } of p.items) {
      if (!ingredient?.active_group) continue;
      if (!rows.has(ingredient.id)) rows.set(ingredient.id, { name: ingredient.common_name, functions: ingredient.functions, strong: isStrong(ingredient), productIds: [] });
      rows.get(ingredient.id).productIds.push(p.id);
    }
  }
  return [...rows.values()].sort((a, b) => b.productIds.length - a.productIds.length || a.name.localeCompare(b.name));
}
