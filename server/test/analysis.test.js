import test from 'node:test';
import assert from 'node:assert/strict';
import { ingredients as seed } from '../src/seed/ingredients.js';
import { rules as seedRules } from '../src/seed/rules.js';
import { matchList, matchName, normalise, splitList } from '../src/analysis/parse.js';
import { analyse } from '../src/analysis/compatibility.js';
import { checkIngredients } from '../src/analysis/check.js';
import { checkRoutine, planRoutine } from '../src/analysis/routine.js';
import { recommend } from '../src/analysis/recommend.js';

const ingredients = seed.map((x, n) => ({ ...x, id: n + 1 }));
const nameMap = new Map(ingredients.flatMap((x) => [x.inci_name, x.common_name, ...x.aliases].map((n) => [normalise(n), x])));
const rules = seedRules.map((r) => ({ ...r, source_name: r.source[0], source_url: r.source[1] }));
const profile = { skin_type: 'oily', concerns: ['acne', 'sensitivity'], irritants: [] };
const product = (name, list, type = 'serum') => ({ id: name, name, type, items: matchList(list, nameMap) });
const run = (products, extra = {}) => analyse(products, { rules, nameMap, profile: null, ...extra });

test('no two starter ingredients share a name', () => {
  const owner = new Map();
  for (const x of ingredients) for (const n of [x.inci_name, x.common_name, ...x.aliases]) {
    const key = normalise(n);
    assert.ok(!owner.has(key) || owner.get(key) === x.id, `duplicate name: ${n}`);
    owner.set(key, x.id);
  }
});

test('reads real-world ingredient lists', () => {
  assert.deepEqual(splitList('Ingredients: Water, 1,2-Hexanediol, Glycerin.'), ['Water', '1,2-Hexanediol', 'Glycerin']);
  assert.deepEqual(splitList('Water\nGlycerin\n\nwater'), ['Water', 'Glycerin']);
  assert.equal(matchName('Water (Aqua)', nameMap).inci_name, 'Aqua');
  assert.equal(matchName('Aqua/Water/Eau', nameMap).inci_name, 'Aqua');
  assert.equal(matchName('SALICYLIC ACID 2%', nameMap).inci_name, 'Salicylic Acid');
  assert.equal(matchName('Camellia Sinensis (Green Tea) Leaf Extract', nameMap).common_name, 'Green Tea Extract');
  assert.equal(matchName('Vitamin B3', nameMap).inci_name, 'Niacinamide');
});

test('unknown ingredients are reported, never guessed', () => {
  const [r] = checkIngredients(matchList('Mystery Extract', nameMap), { profile, nameMap });
  assert.equal(r.status, 'unknown');
  assert.equal(matchName('Salicylic', nameMap), null);
});

test('demo scenario: salicylic acid in all 3 products', () => {
  const r = run(['BHA Serum', 'Toner', 'Acne Treatment'].map((n) => product(n, 'Water, Salicylic Acid')));
  assert.equal(r.level, 'caution');
  const f = r.findings[0];
  assert.equal(f.title, 'Potential ingredient overlap');
  assert.match(f.message, /^Salicylic Acid was found in all 3 products\./);
  assert.ok(f.source.url);
  assert.doesNotMatch(JSON.stringify(r), /cannot be used together/i);
});

test('rules match pairs across products, not inside one product', () => {
  const both = run([product('A', 'Retinol, Glycolic Acid'), product('B', 'Water, Glycerin')]);
  assert.equal(both.findings.filter((f) => f.kind === 'pair').length, 0);
  const split = run([product('A', 'Retinol'), product('B', 'Glycolic Acid')]);
  assert.ok(split.findings.some((f) => f.title === 'Retinoid with an exfoliating acid'));
});

test('different acids still count as exfoliant overlap', () => {
  const r = run([product('A', 'Glycolic Acid'), product('B', 'Salicylic Acid')]);
  assert.ok(r.findings.some((f) => f.title === 'Potential exfoliant overlap'));
});

test('gentle products give no warning', () => {
  const r = run([product('A', 'Water, Glycerin'), product('B', 'Panthenol')]);
  assert.equal(r.level, 'none');
  assert.deepEqual(r.findings, []);
});

test('irritants match by name, group and unknown name', () => {
  const check = (irritants, list) => run([product('A', list), product('B', 'Water')], { profile: { ...profile, irritants } }).level;
  assert.equal(check(['perfume'], 'Water, Parfum'), 'alert');
  assert.equal(check(['High-strength AHA'], 'Glycolic Acid'), 'alert');
  assert.equal(check(['Mystery Extract'], 'mystery extract'), 'alert');
  assert.equal(check(['Fragrance'], 'Water, Glycerin'), 'none');
});

test('routine: A/B nights and AM/PM separation remove the warning', () => {
  const step = (name, list, period, frequency = 'daily', days = []) => ({ ...product(name, list), period, frequency, days });
  const pairs = (...steps) => checkRoutine(steps, { rules, nameMap, profile: null }).filter((n) => n.level === 'caution').length;
  assert.equal(pairs(step('A', 'Retinol', 'evening'), step('B', 'Glycolic Acid', 'evening')), 1);
  assert.equal(pairs(step('A', 'Retinol', 'evening', 'alternate_a'), step('B', 'Glycolic Acid', 'evening', 'alternate_b')), 0);
  assert.equal(pairs(step('A', 'Retinol', 'evening'), step('B', 'Glycolic Acid', 'morning')), 0);
  assert.equal(pairs(step('A', 'Lactic Acid', 'evening'), step('B', 'Glycolic Acid', 'morning')), 1, 'two exfoliants on one day');
  assert.equal(pairs(step('A', 'Lactic Acid', 'evening', 'days', [0]), step('B', 'Glycolic Acid', 'evening', 'days', [1])), 0);
  assert.equal(pairs(step('A', 'Retinol', 'evening', 'alternate_a'), step('B', 'Glycolic Acid', 'evening', 'days', [1])), 0);
  assert.equal(pairs(step('A', 'Retinol', 'evening', 'alternate_a'), step('B', 'Glycolic Acid', 'evening', 'days', [2])), 1);
});

test('the suggested plan has no conflicts and explains what it sets aside', () => {
  const products = [product('BHA', 'Salicylic Acid'), product('Toner', 'Salicylic Acid', 'toner'), product('Ret', 'Retinol'), product('BP', 'Benzoyl Peroxide', 'treatment'), product('Scent', 'Parfum')];
  const plan = planRoutine(products, { profile: { ...profile, irritants: ['fragrance'] }, nameMap });
  assert.equal(plan.setAside.length, 2);
  assert.ok(plan.setAside.every((x) => x.reason));
  const steps = plan.steps.map((s) => ({ ...s, id: s.productId, days: [], items: products.find((p) => p.id === s.productId).items }));
  assert.equal(checkRoutine(steps, { rules, nameMap, profile: null }).filter((n) => n.level === 'caution').length, 0);
});

test('recommendations respect skin type and irritants', () => {
  const r = recommend({ ...profile, irritants: ['Niacinamide'] }, { ingredients, nameMap });
  assert.match(r.productGuide.find((g) => g.type === 'cleanser').title, /gel cleanser/i);
  assert.ok(r.leftOut.some((x) => x.name.startsWith('Niacinamide')));
  assert.ok(!r.consider.some((x) => x.name.startsWith('Niacinamide')));
  assert.ok(r.slowly.some((x) => x.name === 'Salicylic Acid'));
});
