// Ingredient Checker: one note for each ingredient in a list, based on the skin profile.
import { CONCERN_LABELS, inGroup, irritantMatcher, isStrong, traits } from './profile.js';

const words = (keys) => keys.map((k) => CONCERN_LABELS[k]).join(' and ');

/** items: [{raw, ingredient}], otherProducts: the user's saved products to compare with */
export function checkIngredients(items, { profile, nameMap, otherProducts = [] }) {
  const mine = traits(profile);
  const findIrritant = irritantMatcher(profile?.irritants, nameMap);

  return items.map((item) => {
    const { raw, ingredient } = item;
    const irritant = findIrritant(item);
    const note = (status, label, reason) => ({ raw, ingredient, status, label, reason });

    if (irritant) return note('alert', 'On your irritant list', `You listed “${irritant}” as something that irritated your skin.`);
    if (!ingredient) return note('unknown', 'Not in our database', 'We cannot identify this name, so we did not analyse it. Check the spelling on the label.');

    if (isStrong(ingredient)) {
      const group = ['exfoliant', 'retinoid', 'benzoyl_peroxide'].find((g) => inGroup(ingredient, g));
      const shared = otherProducts.filter((p) => p.items.some((x) => inGroup(x.ingredient, group)));
      if (shared.length) {
        return note('caution', 'Check overlap', `You already have a similar active in ${shared.map((p) => p.name).join(', ')}.`);
      }
    }
    const care = ingredient.caution_for.filter((c) => mine.has(c));
    if (care.length) return note('caution', 'Use with care', `Your profile includes ${words(care)}. ${ingredient.precautions}`.trim());

    const helps = ingredient.concerns.filter((c) => mine.has(c));
    if (helps.length) return note('good', 'Good match', `Often used for ${words(helps)}, which is in your profile.`);

    return note('neutral', 'No known concern', ingredient.precautions || 'Nothing in our rules for this ingredient.');
  });
}
