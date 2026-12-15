// Server-side data access for the /api routes (Cloudflare Pages Functions).
// The RentCast key lives only here, as the RENTCAST_API_KEY secret.
//
// Sources:
//   - Address autocomplete: Photon (photon.komoot.io), free OpenStreetMap geocoder, no key.
//   - Property records + recorded sales: RentCast /properties (public records).
//   - Active listings: RentCast /listings/sale.
//
// Every upstream response is cached at the edge so repeat lookups don't spend
// RentCast quota (free plan: 50 requests/month).

const RENTCAST = 'https://api.rentcast.io/v1';
const PHOTON = 'https://photon.komoot.io/api/';
const DAY = 86400;

/** Comps are always fetched at this radius and trimmed per request, so changing the radius in the UI costs nothing. */
export const MAX_RADIUS_MILES = 100; // the largest choice in the distance filter (src/lib/compOptions.js)
/** How far back a recorded sale counts as a comp. */
const SOLD_WITHIN_DAYS = 365;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function json(body, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': maxAge ? `private, max-age=${maxAge}` : 'no-store',
    },
  });
}

/** Wraps a route handler: turns thrown HttpErrors (and anything else) into JSON errors. */
export const route = (handler) => async (ctx) => {
  try {
    return await handler(ctx);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Unexpected server error' }, 500);
  }
};

/** GET with an edge cache keyed on the URL. Secrets go in headers, never in the URL, so the key is safe to cache on. */
async function cachedGet(ctx, url, headers, ttl) {
  const cache = caches.default;
  const key = new Request(url);
  const hit = await cache.match(key);
  if (hit) return hit.json();

  const res = await fetch(url, { headers });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    console.error(`Upstream ${res.status} for ${url}: ${text.slice(0, 300)}`);
    if (res.status === 401 || res.status === 403) throw new HttpError(502, 'The data provider rejected the API key.');
    if (res.status === 429) throw new HttpError(429, 'The data provider rate limit or monthly quota was reached.');
    if (res.status === 404) return null;
    throw new HttpError(502, `The data provider returned an error (${res.status}).`);
  }
  const body = await res.text();
  ctx.waitUntil(
    cache.put(key, new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${ttl}` } }))
  );
  return JSON.parse(body);
}

function rentcast(ctx, path, params, ttl = DAY) {
  const apiKey = ctx.env.RENTCAST_API_KEY;
  if (!apiKey) throw new HttpError(503, 'Live data is not configured: RENTCAST_API_KEY is missing.');
  const url = new URL(RENTCAST + path);
  for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, String(v));
  return cachedGet(ctx, url.toString(), { 'X-Api-Key': apiKey, accept: 'application/json' }, ttl);
}

// ---------- address search ----------

const STATES = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT',
  Delaware: 'DE', 'District of Columbia': 'DC', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL',
  Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD',
  Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT',
  Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY',
  'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA',
  'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT',
  Vermont: 'VT', Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY',
  'Puerto Rico': 'PR',
};
const stateCode = (s) => (s && s.length === 2 ? s.toUpperCase() : STATES[s] ?? null);

/** Suggestions [{ id, line, sub }]. The id is a full "Street, City, ST Zip" address, which is what RentCast looks up. */
export async function searchAddresses(ctx, query, near) {
  const params = { q: query, limit: 10, layer: 'house', lang: 'en' };
  if (near) Object.assign(params, { lat: near.lat, lon: near.lng });
  const url = new URL(PHOTON);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const data = await cachedGet(ctx, url.toString(), { 'user-agent': 'akin (property comps prototype)' }, 7 * DAY);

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

// ---------- properties and comps ----------

const day = (iso) => (iso ? String(iso).slice(0, 10) : null);

export function distanceMiles(a, b) {
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Maps a RentCast property record or sale listing to the app's property shape (see src/data/provider.js). */
export function toProperty(r, extra = {}) {
  return {
    id: r.formattedAddress,
    address: {
      line: [r.addressLine1, r.addressLine2].filter(Boolean).join(' '),
      city: r.city,
      state: r.state,
      zip: r.zipCode,
    },
    lat: r.latitude,
    lng: r.longitude,
    type: r.propertyType ?? null,
    status: 'off-market',
    price: null,
    date: null,
    lastSalePrice: r.lastSalePrice ?? null,
    lastSaleDate: day(r.lastSaleDate),
    beds: r.bedrooms ?? null,
    baths: r.bathrooms ?? null,
    sqft: r.squareFootage ?? null,
    lotSqft: r.lotSize ?? null,
    yearBuilt: r.yearBuilt ?? null,
    mls: r.mlsNumber ?? null,
    photos: [],
    source: 'RentCast',
    ...extra,
  };
}

function cleanAddress(id) {
  const a = String(id ?? '').trim().replace(/\s+/g, ' ');
  if (a.length < 8 || a.length > 200 || !a.includes(',')) throw new HttpError(400, 'Expected a full address: "Street, City, ST Zip".');
  return a;
}

export async function getProperty(ctx, id) {
  const records = await rentcast(ctx, '/properties', { address: cleanAddress(id), limit: 1 }, 7 * DAY);
  const r = Array.isArray(records) ? records[0] : null;
  if (!r || r.latitude == null) throw new HttpError(404, 'No property record found for that address.');
  return toProperty(r);
}

/**
 * Nearby recorded sales (last 12 months, from public records) plus active sale listings, closest first.
 * Costs 3 RentCast requests on a cold cache (subject + sales + listings), 0 after.
 */
export async function getComparables(ctx, id, { radiusMiles = 1, limit = 12 } = {}) {
  const subject = await getProperty(ctx, id);
  const at = { latitude: subject.lat, longitude: subject.lng, radius: MAX_RADIUS_MILES };
  const [sales, listings] = await Promise.all([
    rentcast(ctx, '/properties', { ...at, saleDateRange: `*:${SOLD_WITHIN_DAYS}`, limit: 200 }),
    rentcast(ctx, '/listings/sale', { ...at, status: 'Active', limit: 200 }),
  ]);

  const byId = new Map();
  for (const r of sales ?? []) {
    if (!r.lastSalePrice || r.latitude == null) continue;
    byId.set(r.formattedAddress, toProperty(r, { status: 'sold', price: r.lastSalePrice, date: day(r.lastSaleDate) }));
  }
  // An active listing is more current than an older recorded sale of the same house.
  for (const r of listings ?? []) {
    if (!r.price || r.latitude == null) continue;
    byId.set(r.formattedAddress, toProperty(r, { status: 'active', price: r.price, date: day(r.listedDate) }));
  }
  byId.delete(subject.id);

  return [...byId.values()]
    .map((p) => ({ ...p, distance: distanceMiles(subject, p) }))
    .filter((p) => p.distance <= radiusMiles)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}
