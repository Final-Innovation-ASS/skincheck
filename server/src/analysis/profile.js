// Shared knowledge about skin profiles and ingredient groups.
import { matchName, normalise } from './parse.js';

export const SKIN_TYPES = ['oily', 'dry', 'combination', 'normal'];
export const CONCERNS = ['acne', 'excess_oil', 'large_pores', 'acne_marks', 'dryness', 'sensitivity'];
export const CONCERN_LABELS = {
  acne: 'acne', excess_oil: 'excess oil', large_pores: 'large pores',
  acne_marks: 'acne marks', dryness: 'dryness', sensitivity: 'sensitivity',
};

// AHA, BHA and PHA all count as exfoliants in the rules.
const FAMILY = { aha: 'exfoliant', bha: 'exfoliant', pha: 'exfoliant' };
export const groupsOf = (ing) => (ing?.active_group ? [ing.active_group, FAMILY[ing.active_group]].filter(Boolean) : []);
export const inGroup = (ing, group) => groupsOf(ing).includes(group);
export const STRONG_GROUPS = ['exfoliant', 'retinoid', 'benzoyl_peroxide'];
export const isStrong = (ing) => STRONG_GROUPS.some((g) => inGroup(ing, g));

// Words people may type as an irritant that mean a whole group: "High-strength AHA", "perfume".
const GROUP_WORDS = [
  [/\baha\b|alpha hydroxy/, 'aha'], [/\bbha\b|beta hydroxy/, 'bha'], [/\bpha\b|polyhydroxy/, 'pha'],
  [/exfoliat|\bacids\b/, 'exfoliant'], [/retinoid|vitamin a\b/, 'retinoid'], [/fragrance|perfume|parfum/, 'fragrance'],
  [/essential oil/, 'essential_oil'], [/\balcohol/, 'drying_alcohol'], [/sulfate|sulphate/, 'sulfate'],
];

/** Returns a function: (item) => the user's own words for the irritant it matches, or null. */
export function irritantMatcher(irritants = [], nameMap) {
  const terms = irritants.map((text) => {
    const key = normalise(text);
    return {
      text, key,
      id: matchName(text, nameMap)?.id,
      groups: GROUP_WORDS.filter(([word]) => word.test(key)).map(([, group]) => group),
    };
  }).filter((t) => t.key);
  return ({ raw, ingredient }) => {
    const hit = terms.find((t) =>
      (ingredient && t.id === ingredient.id) ||
      (ingredient && t.groups.some((g) => inGroup(ingredient, g))) ||
      normalise(raw) === t.key);
    return hit ? hit.text : null;
  };
}

/** The user's concerns, plus what their skin type implies. */
export function traits(profile) {
  if (!profile) return new Set();
  const set = new Set(profile.concerns);
  if (profile.skin_type === 'oily') set.add('excess_oil');
  if (profile.skin_type === 'dry') set.add('dryness');
  return set;
}
