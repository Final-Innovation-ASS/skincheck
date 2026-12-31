// Turns a pasted ingredient list into names, and matches each name with the ingredient database.
// If a name is not recognised we say so. We never guess.

export function normalise(name) {
  return name
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\d+([.,]\d+)?\s*%/g, ' ')   // "Salicylic Acid 2%"
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function splitList(text) {
  const names = text
    .replace(/^\s*(full\s+)?ingredients?(\s+list)?\s*[:：]/i, '')
    // A comma between two digits belongs to a name, as in "1,2-Hexanediol".
    .split(/[\n\r;•·|]+|(?<!\d),|,(?!\d)/)
    .map((s) => s.replace(/^[\s*\-–.]+|[\s*.]+$/g, '').replace(/\s+/g, ' '))
    .filter((s) => /\p{L}/u.test(s));
  const seen = new Set();
  return names.filter((name) => {
    const key = normalise(name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// "Water (Aqua)", "Aqua/Water/Eau" and "Vitamin C (Ascorbic Acid)" each hold several names to try.
function candidates(name) {
  const inside = [...name.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]);
  const outside = name.replace(/\([^)]*\)/g, ' ');
  return [name, outside, ...inside, ...name.split('/'), ...outside.split('/')].map(normalise).filter(Boolean);
}

/** nameMap: Map of normalised name -> ingredient */
export function matchName(name, nameMap) {
  for (const key of candidates(name)) {
    if (nameMap.has(key)) return nameMap.get(key);
  }
  return null;
}

export const matchList = (text, nameMap) =>
  splitList(text).map((raw) => ({ raw, ingredient: matchName(raw, nameMap) }));
