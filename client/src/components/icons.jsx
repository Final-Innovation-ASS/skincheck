// The pictures used across the website. SkinCheck drew the skin pictures; the line icons come from Lucide.
import {
  Anchor, Angry, Archive, Ban, Blend, CalendarClock, CircleMinus, Droplet, DropletOff, Droplets, Eye, Feather, FlaskConical, Flower2, Frown,
  Hand, Heart, Layers, Leaf, Meh, Moon, Palette, RefreshCw, Scale, Shield, ShieldCheck, ShoppingBag, SoapDispenserDroplet, Sparkles, Stethoscope,
  Sun, Target, TriangleAlert, Umbrella, Waves, Zap,
} from 'lucide-react';
import { CONCERNS } from '../labels.js';

// ---- Skin concerns: a close-up of skin in a circle ----
const LENS = <circle cx="24" cy="24" r="21" fill="#F6DDD0" stroke="#6B625E" strokeWidth="2" />;
const CONCERN_ART = {
  acne: <>{LENS}{[[17, 17, 4.500], [31, 21, 5.500], [20, 32, 5]].map(([x, y, r]) => <g key={x}><circle cx={x} cy={y} r={r} fill="#D4675F" /><circle cx={x - 1} cy={y - 1.200} r={r / 2.800} fill="#FFF3E4" /></g>)}</>,
  excess_oil: <>{LENS}<path d="M24 9c6 8 10 13 10 18a10 10 0 0 1-20 0c0-5 4-10 10-18z" fill="#F0BE55" stroke="#8A5F14" strokeWidth="2" strokeLinejoin="round" /><path d="M19 27a5 5 0 0 0 4 5" fill="none" stroke="#FFF6DF" strokeWidth="2.500" strokeLinecap="round" /></>,
  large_pores: <>{LENS}{[[16, 15], [26, 13], [34, 20], [13, 25], [23, 24], [33, 31], [18, 34], [27, 36]].map(([x, y]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx="2.900" ry="2.300" fill="#8C6A5C" />)}</>,
  acne_marks: <>{LENS}<path d="M13 18c2-4 8-4 9 0s-3 6-6 5-4-2-3-5z" fill="#C08A6E" /><path d="M27 15c3-2 8 0 7 4s-6 4-8 2-1-4 1-6z" fill="#D3A287" /><path d="M20 31c3-3 9-2 10 2s-4 5-7 4-5-4-3-6z" fill="#A9745A" /></>,
  dryness: <>{LENS}<path d="M24 4l-3 9 5 6-6 7 4 7-3 11M26 19l9-3 8 4M20 26l-9-2-7 3M24 33l8 1 5 5" fill="none" stroke="#9A6B55" strokeWidth="2.200" strokeLinejoin="round" strokeLinecap="round" /></>,
  sensitivity: <>{LENS}<circle cx="24" cy="24" r="15" fill="#EDA59B" /><circle cx="24" cy="24" r="10" fill="#DC7D72" /><path d="M26 13l-8 12h6l-2 10 8-12h-6z" fill="#FFF3E4" stroke="#8A3A32" strokeWidth="1.600" strokeLinejoin="round" /></>,
};
export function ConcernIcon({ name, size = 40 }) {
  return <svg className="art" viewBox="0 0 48 48" width={size} height={size} aria-hidden>{CONCERN_ART[name]}</svg>;
}
/** Small pictures with their names beside them. */
export const ConcernList = ({ names }) => (
  <span className="concern-list">{names.map((c) => <span key={c}><ConcernIcon name={c} size={24} />{CONCERNS[c]}</span>)}</span>
);

// ---- Skin types: a face ----
const HAIR = <path d="M7 27C5 11 14 4 24 4s19 7 17 23c-2-5-4-8-7-11-6 3-14 3-20 0-3 3-5 6-7 11z" fill="#6B625E" />;
const face = (skin, extra, mouth = 'M19 35c3 2.500 7 2.500 10 0') => (
  <><path d="M9 24c0 13 7 20 15 20s15-7 15-20c0-9-6-15-15-15S9 15 9 24z" fill={skin} stroke="#6B625E" strokeWidth="1.800" />{extra}{HAIR}
    <path d={`M15.500 26c1.200 1.500 3.300 1.500 4.500 0M28 26c1.200 1.500 3.300 1.500 4.500 0${mouth}`} fill="none" stroke="#3B3431" strokeWidth="1.800" strokeLinecap="round" /></>
);
const drop = (x, y, s = 1) => <path key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} d="M0-4c2.200 3 3.400 4.600 3.400 6.300a3.400 3.400 0 0 1-6.800 0C-3.400.6-2.200-1 0-4z" fill="#F0BE55" stroke="#8A5F14" strokeWidth="1" />;
const TYPE_ART = {
  oily: face('#F9E3C4', <>{drop(24, 21)}{drop(14.500, 33, 0.850)}{drop(33.500, 33, 0.850)}</>),
  dry: face('#F4DDD3', <path d="M12 31l3 1.500-1 2.500 3 1M36 31l-3 1.500 1 2.500-3 1M21 20l2 1.500 2-1.500 2 1.500" fill="none" stroke="#A8684F" strokeWidth="1.500" strokeLinejoin="round" strokeLinecap="round" />, 'M19 36c3-1.500 7-1.500 10 0'),
  combination: face('#F4DDD3', <><path d="M14 18h20v5h-7v9h-6v-9h-7z" fill="#F3CF85" />{drop(24, 22, 0.800)}</>),
  normal: face('#F8E2D6', <><circle cx="14.500" cy="31" r="2.600" fill="#EDB3A8" /><circle cx="33.500" cy="31" r="2.600" fill="#EDB3A8" /></>, 'M18 33.500c3 4 9 4 12 0'),
};
export function SkinTypeIcon({ name, size = 64 }) {
  return <svg className="art" viewBox="0 0 48 48" width={size} height={size} aria-hidden>{TYPE_ART[name]}</svg>;
}

// ---- What an ingredient does ----
const FUNCTIONS = {
  Hydrating: Droplets, Moisturising: Droplet, Soothing: Leaf, 'Barrier support': Shield, Exfoliating: Layers, 'Acne care': Target,
  Brightening: Sparkles, Antioxidant: ShieldCheck, 'Oil control': DropletOff, 'Skin renewal': RefreshCw, Smoothing: Waves, 'Skin conditioning': Heart,
  Solvent: FlaskConical, Softening: Feather, 'Skin protecting': Umbrella, 'UV filter': Sun, Colourant: Palette, Fragrance: Flower2,
  Preservative: Archive, 'Preservative booster': Archive, 'pH adjuster': Scale, Texture: Blend, Stabiliser: Anchor, Cleansing: SoapDispenserDroplet,
};
const TONES = {
  Hydrating: 'mint', Moisturising: 'mint', Soothing: 'mint', 'Barrier support': 'mint', Exfoliating: 'butter', 'Skin renewal': 'butter',
  Brightening: 'butter', 'UV filter': 'butter', Fragrance: 'rose', 'Acne care': 'rose', 'Oil control': 'rose',
};
export function FunctionIcon({ name, size = 22 }) {
  const Icon = FUNCTIONS[name] ?? FlaskConical;   // admins can add new functions
  return <span className={`fn-icon ${TONES[name] ?? ''}`} aria-hidden><Icon size={size} /></span>;
}
export const FunctionList = ({ names }) => (
  <span className="fn-list">{names.map((f) => <span key={f}><FunctionIcon name={f} size={16} />{f}</span>)}</span>
);

// ---- Skin diary ----
const SYMPTOM_ICONS = { stinging: Zap, itching: Hand, peeling: Layers };
export function SymptomIcon({ name, size = 28 }) {
  const art = { redness: 'sensitivity', dryness: 'dryness', breakout: 'acne' }[name];
  if (art) return <ConcernIcon name={art} size={size} />;
  const Icon = SYMPTOM_ICONS[name];
  return <Icon size={size - 4} aria-hidden />;
}
export function SeverityIcon({ name, size = 26 }) {
  const Icon = { mild: Meh, moderate: Frown, severe: Angry }[name];
  return <Icon size={size} aria-hidden />;
}

// ---- Advice: the first matching word picks the picture ----
const ADVICE = [
  [/pharmacist|dermatologist|doctor|pregnan/i, Stethoscope], [/leaving .* out/i, Ban], [/sunscreen/i, Sun], [/patch test|introduce/i, Hand],
  [/redness|watch/i, Eye], [/barrier|moisturizer/i, Shield], [/night|evening|times of day/i, Moon], [/how often/i, CalendarClock],
  [/reducing|only one/i, CircleMinus], [/buying/i, ShoppingBag],
];
export function AdviceIcon({ text }) {
  const Icon = ADVICE.find(([words]) => words.test(text))?.[1] ?? Heart;
  return <span className="fn-icon mint" aria-hidden><Icon size={24} /></span>;
}
export function LevelIcon({ level, size = 56 }) {
  const Icon = { none: ShieldCheck, info: ShieldCheck }[level] ?? TriangleAlert;
  return <Icon size={size} strokeWidth={1.600} aria-hidden />;
}

/** Shows where the ingredient list is on real packaging. */
export function LabelPicture() {
  return (
    <svg className="label-picture" viewBox="0 0 220 190" aria-hidden>
      <path d="M50 8h40v24H50z" fill="#D9A6A0" stroke="#6B625E" strokeWidth="2.500" strokeLinejoin="round" />
      <rect x="22" y="32" width="96" height="150" rx="16" fill="#fff" stroke="#6B625E" strokeWidth="2.500" />
      <path d="M38 52h64M38 62h44" stroke="#D8CCC1" strokeWidth="5" strokeLinecap="round" />
      <rect x="31" y="78" width="78" height="66" rx="8" fill="#F8E6C9" stroke="#C98F2B" strokeWidth="2.500" />
      <text x="39" y="95" fontSize="11" fontWeight="700" fill="#3B3431">Ingredients:</text>
      <path d="M40 106h60M40 117h54M40 128h60M40 138h34" stroke="#A58A5C" strokeWidth="4" strokeLinecap="round" />
      <path d="M38 160h30" stroke="#D8CCC1" strokeWidth="5" strokeLinecap="round" />
      <path d="M208 111h-86m12-11l-12 11 12 11" fill="none" stroke="#6B625E" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <text x="140" y="92" fontSize="14" fontWeight="600" fill="#3B3431">Copy this</text>
    </svg>
  );
}
