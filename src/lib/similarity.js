// How alike a property is to the one being priced, ignoring price.
//
// Each factor scores 0 (identical) to 1 (very different), then factors are
// weighted and averaged. The weights follow the order appraisers usually adjust
// for: living area and location first, then rooms, age, lot, property type, and
// how recent the sale or listing is. Missing data counts as a middling difference
// rather than a perfect match, so sparse records don't win by default.

const FACTORS = [
  // [label, weight, (subject, comp) => difference from 0 to 1, or null if unknown]
  ['living area', 3, (s, c) => ratio(Math.abs(c.sqft - s.sqft), s.sqft * 0.4)], // 40% bigger or smaller = fully different
  ['location', 2.5, (s, c) => (c.distance == null ? null : clamp(c.distance / 1))], // 1 mi away = fully different
  ['bedrooms', 1.5, (s, c) => ratio(Math.abs(c.beds - s.beds), 2)],
  ['bathrooms', 1.5, (s, c) => ratio(Math.abs(c.baths - s.baths), 2)],
  ['age', 1, (s, c) => ratio(Math.abs(c.yearBuilt - s.yearBuilt), 30)],
  ['lot size', 1, (s, c) => ratio(Math.abs(c.lotSqft - s.lotSqft), s.lotSqft * 0.5)],
  ['property type', 1.5, (s, c) => (!s.type || !c.type ? null : s.type.toLowerCase() === c.type.toLowerCase() ? 0 : 1)],
  ['recency', 0.75, (s, c) => (c.date ? clamp(monthsAgo(c.date) / 12) : null)], // a year old = fully different
];

const UNKNOWN = 0.5;

function clamp(x) {
  return Math.max(0, Math.min(1, x));
}
function ratio(diff, scale) {
  return Number.isFinite(diff) && scale > 0 ? clamp(diff / scale) : null;
}
function monthsAgo(iso) {
  return Math.max(0, (Date.now() - new Date(iso + 'T00:00:00').getTime()) / (30.44 * 86400000));
}

/** 0 = identical, 1 = completely different. */
export function dissimilarity(subject, comp) {
  let total = 0;
  let weights = 0;
  for (const [, weight, diff] of FACTORS) {
    const d = diff(subject, comp);
    total += weight * (d ?? UNKNOWN);
    weights += weight;
  }
  return total / weights;
}

/** The id of the comp most like the subject, or null when there are none. */
export function mostSimilarId(subject, comps) {
  let best = null;
  for (const c of comps) {
    const score = dissimilarity(subject, c);
    if (!best || score < best.score) best = { id: c.id, score };
  }
  return best?.id ?? null;
}

export const SIMILARITY_BASIS = 'size, location, bedrooms, bathrooms, age, lot size, property type and how recent the sale is';
