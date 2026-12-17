// Server-side data access for the /api routes (Cloudflare Pages Functions).
//
//   Address suggestions:   Photon (./geocode.js), whatever the source.
//   Properties and comps:  the source picked by DATA_PROVIDER (./sources/index.js): RentCast,
//                          or an MLS over the RESO Web API (Bridge first).
//
// A source finds the subject and its nearby candidates; ranking them (one entry per house, the
// subject left out, closest first) is the same for every source and lives here.
// Secrets live only on the server, as Cloudflare Pages secrets (.dev.vars locally).

import { cleanAddress, parseAddress, streetKey } from './address.js';
import { distanceMiles } from './geo.js';
import { sourceFor } from './sources/index.js';

export { HttpError, json, route } from './http.js';
export { searchAddresses } from './geocode.js';
export { distanceMiles };

/** The largest distance the client asks for (src/lib/compOptions.js). */
export const MAX_RADIUS_MILES = 100;

export function getProperty(ctx, id) {
  return sourceFor(ctx.env).getProperty(ctx, cleanAddress(id));
}

/** Homes sold in the last 12 months or for sale now, closest first. */
export async function getComparables(ctx, id, { radiusMiles = 1, limit = 12 } = {}) {
  const source = sourceFor(ctx.env);
  const subject = await source.getProperty(ctx, cleanAddress(id));
  const candidates = await source.getNearby(ctx, subject, { radiusMiles, limit });
  return rankComparables(subject, candidates, { radiusMiles, limit });
}

/** Same house: number, street, unit and ZIP agree, however the address was written. */
export function sameHouse(a, b) {
  const x = parseAddress(a), y = parseAddress(b);
  return Boolean(x.number) && x.number === y.number && streetKey(x.street) === streetKey(y.street)
    && (x.unit ?? '').toLowerCase() === (y.unit ?? '').toLowerCase()
    && (!x.zip || !y.zip || x.zip === y.zip);
}

/** For two records of one house: a current listing beats a past sale; otherwise the newer one wins. */
function better(a, b) {
  const current = (p) => (p.status === 'active' || p.status === 'pending' ? 1 : 0);
  if (current(a) !== current(b)) return current(a) > current(b) ? a : b;
  return (a.date ?? '') >= (b.date ?? '') ? a : b;
}

export function rankComparables(subject, candidates, { radiusMiles, limit }) {
  const byId = new Map();
  for (const p of candidates) {
    if (!p || p.price == null || p.lat == null || p.lng == null) continue;
    if (p.id === subject.id || sameHouse(p.id, subject.id)) continue;
    const prev = byId.get(p.id);
    byId.set(p.id, prev ? better(prev, p) : p);
  }
  return [...byId.values()]
    .map((p) => ({ ...p, distance: distanceMiles(subject, p) }))
    .filter((p) => p.distance <= radiusMiles)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}
