// Personalised recommendations: product types, textures and ingredients. Never brands or products.
import { CONCERN_LABELS, irritantMatcher, isStrong, traits } from './profile.js';

const GUIDE = {
  oily: {
    cleanser: ['Gentle gel cleanser', 'Removes oil without leaving skin tight.'],
    serum: ['Water-based, lightweight serum', 'Absorbs quickly and does not feel greasy.'],
    moisturizer: ['Lightweight lotion or gel moisturizer', 'Oily skin still needs water; light textures sit better.'],
    sunscreen: ['Light fluid or gel sunscreen', 'Easier to wear daily in hot, humid weather.'],
  },
  dry: {
    cleanser: ['Hydrating cream or milk cleanser', 'Cleans without stripping oils your skin needs.'],
    serum: ['Hydrating serum', 'Look for humectants that hold water in the skin.'],
    moisturizer: ['Cream moisturizer', 'Richer textures slow water loss.'],
    sunscreen: ['Cream sunscreen', 'Moisturises while it protects.'],
  },
  combination: {
    cleanser: ['Gentle cleanser', 'Balanced enough for both oily and dry areas.'],
    serum: ['Lightweight serum', 'You can apply it only where you need it.'],
    moisturizer: ['Gel-cream or lightweight lotion', 'Add a little more on dry areas.'],
    sunscreen: ['Light lotion sunscreen', 'Comfortable on the T-zone and cheeks.'],
  },
  normal: {
    cleanser: ['Gentle cleanser', 'Keep it simple; there is no need for strong cleansing.'],
    serum: ['Any lightweight serum (optional)', 'Choose one only if you have a goal in mind.'],
    moisturizer: ['Lotion or light cream', 'Pick the texture you enjoy using.'],
    sunscreen: ['Any broad-spectrum sunscreen', 'The best one is the one you wear every day.'],
  },
};

// Which ingredients to consider for each concern, in order.
const FOR_CONCERN = {
  excess_oil: ['Niacinamide', 'Zinc PCA'],
  acne: ['Salicylic Acid', 'Azelaic Acid', 'Niacinamide'],
  large_pores: ['Niacinamide', 'Salicylic Acid'],
  acne_marks: ['Niacinamide', 'Azelaic Acid', 'Ascorbic Acid'],
  dryness: ['Glycerin', 'Hyaluronic Acid', 'Ceramide NP'],
  sensitivity: ['Ceramide NP', 'Panthenol', 'Glycerin'],
};

export function recommend(profile, { ingredients, nameMap }) {
  const mine = traits(profile);
  const sensitive = mine.has('sensitivity');
  const productGuide = Object.entries(GUIDE[profile.skin_type]).map(([type, [title, why]]) => ({
    type, title,
    why: sensitive
      ? `${why} ${{ cleanser: 'Choose a simple, fragrance-free formula.', serum: 'Fewer actives at once is easier on sensitive skin.', moisturizer: 'Look for barrier support, such as ceramides.', sunscreen: 'Mineral filters are one option to try.' }[type]}`
      : why,
  }));

  const byName = new Map(ingredients.map((x) => [x.inci_name, x]));
  const findIrritant = irritantMatcher(profile.irritants, nameMap);
  const picked = new Map();
  const wanted = mine.size ? [...mine] : ['dryness'];
  for (const concern of wanted) {
    for (const name of FOR_CONCERN[concern]) {
      const ingredient = byName.get(name);
      if (!ingredient) continue;
      if (!picked.has(name)) picked.set(name, { ingredient, reasons: [], concerns: [] });
      picked.get(name).reasons.push(CONCERN_LABELS[concern]);
      if (mine.size) picked.get(name).concerns.push(concern);
    }
  }
  const result = { consider: [], slowly: [], leftOut: [] };
  for (const { ingredient, reasons, concerns } of picked.values()) {
    const entry = {
      id: ingredient.id, name: ingredient.common_name, functions: ingredient.functions, concerns,
      why: mine.size ? `For ${reasons.join(', ')}` : 'Basic hydration for any skin', precautions: ingredient.precautions,
    };
    const irritant = findIrritant({ raw: ingredient.inci_name, ingredient });
    if (irritant) result.leftOut.push({ ...entry, why: `You listed “${irritant}” as an irritant` });
    else if (isStrong(ingredient) || ingredient.caution_for.some((c) => mine.has(c))) result.slowly.push(entry);
    else result.consider.push(entry);
  }
  return { productGuide, ...result };
}
