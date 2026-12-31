// Simple line drawings of packaging, one for each product type.
const SHAPES = {
  cleanser: <><path d="M14 16h20l-2.500 26h-15z" /><path d="M17 8h14v8H17z" /><path d="M18 26h12" /></>,
  toner: <><rect x="15" y="15" width="18" height="27" rx="4" /><path d="M19 7h10v8H19z" /><path d="M15 24h18v9H15z" /></>,
  serum: <><rect x="15" y="21" width="18" height="21" rx="4" /><path d="M19 15h10v6H19z" /><path d="M21 15V9a3 3 0 0 1 6 0v6M24 21v13" /></>,
  treatment: <><path d="M17 40h14l2-24H15z" /><path d="M20 16l1.500-8h5L28 16" /><path d="M19 30h10" /></>,
  moisturizer: <><rect x="9" y="22" width="30" height="18" rx="5" /><rect x="11" y="13" width="26" height="9" rx="2" /><path d="M16 31h16" /></>,
  sunscreen: <><path d="M15 10h18v26H15z" /><path d="M19 36h10v6H19z" /><circle cx="24" cy="22" r="4" /><path d="M24 14.500v1.500M24 28v1.500M16.900 22H18M30 22h1.100" /></>,
  mask: <><path d="M12 12c8-3 16-3 24 0 1 14-3 26-12 30-9-4-13-16-12-30z" /><path d="M17 22c1.500-1.500 3.500-1.500 5 0M26 22c1.500-1.500 3.500-1.500 5 0M21 32c2 1.500 4 1.500 6 0" /></>,
  other: <><rect x="13" y="14" width="22" height="28" rx="4" /><path d="M18 7h12v7H18z" /></>,
};
export default function ProductIcon({ type, color }) {
  return (
    <span className={`product-icon ${type}`} style={color && { background: color }} aria-hidden>
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinejoin="round" strokeLinecap="round">{SHAPES[type] ?? SHAPES.other}</svg>
    </span>
  );
}
