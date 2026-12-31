// Demo accounts for the role switcher. The story follows section 12 of the project overview:
// oily, acne-prone, sensitive skin with three products that all contain salicylic acid.
export const PERSONAS = {
  free: { email: 'free@demo.skincheck.invalid', name: 'Fah (Demo Free)' },
  premium: { email: 'premium@demo.skincheck.invalid', name: 'Praew (Demo Premium)' },
  admin: { email: 'admin@demo.skincheck.invalid', name: 'Demo Admin' },
};
export const EXTRAS = [
  ['mint@demo.skincheck.invalid', 'Mint (Demo)', 'free'], ['ton@demo.skincheck.invalid', 'Ton (Demo)', 'premium'],
  ['beam@demo.skincheck.invalid', 'Beam (Demo)', 'free'],
];

const ACNE_SET = [
  ['BHA Serum', 'serum', 'Water, Niacinamide, Butylene Glycol, Salicylic Acid, Panthenol, Phenoxyethanol'],
  ['Exfoliating Toner', 'toner', 'Aqua, Glycerin, Salicylic Acid, Betaine, Allantoin, Citric Acid'],
  ['Acne Treatment', 'treatment', 'Aqua, Propanediol, Salicylic Acid, Zinc PCA, Xanthan Gum'],
];
const PREMIUM_SET = [
  ['Gentle Gel Cleanser', 'cleanser', 'Aqua, Glycerin, Cocamidopropyl Betaine, Panthenol, Citric Acid, Phenoxyethanol'],
  ...ACNE_SET.slice(0, 2),
  ['Night Retinol Serum', 'serum', 'Aqua, Squalane, Retinol, Ceramide NP, Tocopherol, Bisabolol'],
  ['Vitamin C Serum', 'serum', 'Aqua, Ascorbic Acid, Propanediol, Hyaluronic Acid, Ferulic Acid'],
  ['Barrier Moisturizer', 'moisturizer', 'Aqua, Glycerin, Ceramide NP, Ceramide AP, Ceramide EOP, Cholesterol, Dimethicone'],
  ['Daily Sunscreen', 'sunscreen', 'Aqua, Zinc Oxide, Titanium Dioxide, Niacinamide, Dimethicone'],
];

// [period, product or null, custom name, type, frequency]
const FREE_STEPS = [
  ['morning', null, 'Gentle Gel Cleanser', 'cleanser'], ['morning', null, 'Lightweight Moisturizer', 'moisturizer'], ['morning', null, 'Sunscreen', 'sunscreen'],
  ['evening', null, 'Gentle Cleanser', 'cleanser'], ['evening', 'Exfoliating Toner', null, 'toner'],
  ['evening', 'BHA Serum', null, 'serum', 'alternate_a'], ['evening', null, 'Barrier Moisturizer', 'moisturizer'],
];
const PREMIUM_STEPS = [
  ['morning', 'Gentle Gel Cleanser', null, 'cleanser'], ['morning', 'Vitamin C Serum', null, 'serum'],
  ['morning', 'Barrier Moisturizer', null, 'moisturizer'], ['morning', 'Daily Sunscreen', null, 'sunscreen'],
  ['evening', 'Gentle Gel Cleanser', null, 'cleanser'], ['evening', 'BHA Serum', null, 'serum', 'alternate_a'],
  ['evening', 'Night Retinol Serum', null, 'serum', 'alternate_b'], ['evening', 'Barrier Moisturizer', null, 'moisturizer'],
];

export const demoData = (role) => ({
  profile: { skin_type: 'oily', concerns: ['acne', 'excess_oil', 'sensitivity'], irritants: ['Fragrance'] },
  products: role === 'free' ? ACNE_SET : PREMIUM_SET,
  steps: role === 'free' ? FREE_STEPS : PREMIUM_STEPS,
  reactions: [
    { daysAgo: 3, product: 'BHA Serum', severity: 'mild', symptoms: ['dryness'], note: 'Tight feeling around the nose in the morning.' },
    { daysAgo: 12, product: 'Exfoliating Toner', severity: 'moderate', symptoms: ['redness', 'stinging'], note: 'Used it on the same night as the serum.' },
  ],
});
