// Starter compatibility rules. A pair was only included if we found a published source for it.
const DERMNET = ['DermNet: Topical therapy for acne', 'https://dermnetnz.org/cme/follicular/topical-therapy-for-acne'];
const GOODRX = ['GoodRx: Retinol burn', 'https://www.goodrx.com/classes/retinoids/retinol-burn'];
const AAD = ['American Academy of Dermatology: Retinoid or retinol?', 'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol'];
const FDA = ['US FDA: Alpha Hydroxy Acids', 'https://www.fda.gov/cosmetics/cosmetic-ingredients/alpha-hydroxy-acids'];
const BPO_STUDY = ['Study: tretinoin stability with benzoyl peroxide (PMC2958193)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2958193'];

const FREQUENCY = 'Check how often you use each product.';
const SPLIT = 'Consider using them on different nights.';

const r = (group_a, group_b, level, title, explanation, suggestions, source) => ({ group_a, group_b, level, title, explanation, suggestions, source });

export const rules = [
  r('exfoliant', 'exfoliant', 'caution', 'Potential exfoliant overlap', 'Using several exfoliating products may increase the risk of dryness or irritation, depending on the formula and how often you use them.', [FREQUENCY, 'Consider reducing the number of exfoliating products.', SPLIT], DERMNET),
  r('retinoid', 'retinoid', 'caution', 'Potential retinoid overlap', 'More than one vitamin A product may increase dryness, redness or peeling, depending on the formula and how often you use them.', [FREQUENCY, 'Consider keeping only one retinoid product in your routine.'], AAD),
  r('retinoid', 'exfoliant', 'caution', 'Retinoid with an exfoliating acid', 'Both can dry the skin. Using them close together may increase irritation, especially when you are new to either one.', [SPLIT, 'Introduce one new active at a time.'], GOODRX),
  r('retinoid', 'benzoyl_peroxide', 'caution', 'Retinoid with benzoyl peroxide', 'Together they may be more drying. Lab studies also found that benzoyl peroxide can break down some older tretinoin formulas, while others stayed stable, so it depends on the product.', ['Consider benzoyl peroxide in the morning and the retinoid in the evening, unless your doctor told you otherwise.'], BPO_STUDY),
  r('benzoyl_peroxide', 'exfoliant', 'caution', 'Benzoyl peroxide with an exfoliating acid', 'Both are used for acne and both can be drying, so the irritation may add up.', [FREQUENCY, 'Consider using them at different times of day.'], DERMNET),
  r('benzoyl_peroxide', 'benzoyl_peroxide', 'caution', 'Potential benzoyl peroxide overlap', 'More than one benzoyl peroxide product may add to dryness and irritation.', [FREQUENCY, 'Consider keeping only one benzoyl peroxide product.'], DERMNET),
  r('aha', null, 'info', 'Sun care with AHAs', 'AHAs can make skin more sensitive to the sun while you use them.', ['Use a broad-spectrum sunscreen every morning.'], FDA),
  r('retinoid', null, 'info', 'Using a retinoid', 'Retinoids are usually applied in the evening and started slowly. They are not recommended during pregnancy.', ['Use a broad-spectrum sunscreen of SPF 30 or higher every morning.', 'If you are pregnant or planning to be, ask a doctor before using a retinoid.'], AAD),
];
