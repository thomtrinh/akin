// Address suggestions and coordinates from Photon (photon.komoot.io): a free OpenStreetMap
// geocoder that needs no key. Used whatever the property data source is.

import { cachedGet, DAY } from './http.js';
import { stateCode } from './address.js';

const PHOTON = 'https://photon.komoot.io/api/';
const HEADERS = { 'user-agent': 'akin (property comps prototype)' };

function photon(ctx, params) {
  const url = new URL(PHOTON);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  return cachedGet(ctx, url.toString(), HEADERS, 7 * DAY);
}

/** Suggestions [{ id, line, sub }]. The id is a full "Street, City, ST Zip" address. */
export async function searchAddresses(ctx, query, near) {
  const params = { q: query, limit: 10, layer: 'house', lang: 'en' };
  if (near) Object.assign(params, { lat: near.lat, lon: near.lng });
  const data = await photon(ctx, params);

  const seen = new Set();
  const out = [];
  for (const f of data?.features ?? []) {
    const p = f.properties ?? {};
    const st = stateCode(p.state);
    if (p.countrycode !== 'US' || !p.housenumber || !p.street || !p.city || !st) continue;
    const line = `${p.housenumber} ${p.street}`;
    const sub = `${p.city}, ${st}${p.postcode ? ' ' + p.postcode : ''}`;
    const id = `${line}, ${sub}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, line, sub });
    if (out.length === 6) break;
  }

  // OpenStreetMap is missing many US house numbers, so always offer the exact text typed when it looks like a full address.
  const typed = query.trim().replace(/\s+/g, ' ');
  if (/^\d+\s+\S+/.test(typed) && typed.includes(',') && !seen.has(typed)) {
    out.push({ id: typed, line: typed, sub: 'Look up this exact address' });
  }
  return out;
}

/** Map coordinates { lat, lng } for a full address, or null if it can't be placed. */
export async function geocode(ctx, address) {
  const data = await photon(ctx, { q: address, limit: 1, lang: 'en' });
  const f = data?.features?.[0];
  const [lng, lat] = f?.geometry?.coordinates ?? [];
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}
