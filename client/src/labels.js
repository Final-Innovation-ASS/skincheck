export const SKIN_TYPES = {
  oily: ['Oily', 'Shiny by midday, all over'],
  dry: ['Dry', 'Tight or flaky after washing'],
  combination: ['Combination', 'Oily T-zone, drier cheeks'],
  normal: ['Normal', 'Comfortable most of the time'],
};
export const CONCERNS = {
  acne: 'Acne', excess_oil: 'Excess oil', large_pores: 'Large pores',
  acne_marks: 'Acne marks', dryness: 'Dryness', sensitivity: 'Sensitivity',
};
export const PRODUCT_TYPES = {
  cleanser: 'Cleanser', toner: 'Toner', serum: 'Serum', treatment: 'Treatment',
  moisturizer: 'Moisturizer', sunscreen: 'Sunscreen', mask: 'Mask', other: 'Other',
};
export const FREQUENCIES = {
  daily: 'Every day', alternate_a: 'A days: Mon, Wed, Fri', alternate_b: 'B days: Tue, Thu, Sat', few: '2–3 times a week', days: 'Exact weekdays',
};
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const SYMPTOMS = { redness: 'Redness', dryness: 'Dryness', stinging: 'Stinging', itching: 'Itching', peeling: 'Peeling', breakout: 'Breakout' };
export const SEVERITIES = { mild: 'Mild', moderate: 'Moderate', severe: 'Severe' };
export const ROLES = { guest: 'Guest', free: 'Free', premium: 'Premium', admin: 'Admin' };
export const LEVELS = {
  none: ['No known concerns found', 'good'], info: ['Good to know', 'neutral'],
  caution: ['Use with care', 'caution'], alert: ['Check before using', 'alert'],
};
export const formatDate = (value) => new Date(value.length === 10 ? `${value}T00:00` : value)
  .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const today = () => new Date().toLocaleDateString('en-CA');
export const formatTime = (value) => new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
