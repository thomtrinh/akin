/**
 * Area demographics: the row of neighborhood metrics on the property card, between the address
 * and the facts. Still a work in progress; see "Work in progress" in the README.
 *
 * Each metric is { value, ... } or null while it can't be calculated yet. Search the code for
 * "PIN(area-demographics)" to find everything still to be built.
 */
import { pricePerSqft } from './format.js';

export function areaDemographics(subject, comps) {
  return {
    matchQuality: matchQuality(subject, comps),
    marketValue: marketValue(subject, comps),
    avgPricePerSqft: avgPricePerSqft(comps),
  };
}

// PIN(area-demographics): match quality. How well the nearby homes fit this one, as a simple grade
// (e.g. "4 strong matches"), with a warning when nothing nearby is a good fit. Plan: reuse the
// scores in lib/similarity.js (dissimilarity), pick thresholds for "strong" / "fair" / "poor" by
// testing on real data, and show the warning state in the card. Returns null until then.
function matchQuality(_subject, _comps) {
  return null;
}

// PIN(area-demographics): market value. A + / − showing how far this home is above or below
// market compared with similar homes, size taken into account. Needs real sale data first (the
// sample prices are made up), so build it after a live data source is connected. Returns null until then.
function marketValue(_subject, _comps) {
  return null;
}

/** Average sale price per square foot of the homes that sold nearby. */
function avgPricePerSqft(comps) {
  const values = comps.filter((c) => c.status === 'sold').map(pricePerSqft).filter((v) => v != null);
  if (!values.length) return null;
  return { value: Math.round(values.reduce((a, b) => a + b, 0) / values.length), count: values.length };
}
