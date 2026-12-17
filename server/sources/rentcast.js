// RentCast (api.rentcast.io): public-record property details and recorded sales, plus active listings.
// Secret: RENTCAST_API_KEY. Free plan: 50 requests/month, so everything is cached at the edge and
// comps are always fetched at the largest radius, then trimmed.

import { cachedGet, DAY, HttpError } from '../http.js';

const BASE = 'https://api.rentcast.io/v1';
/** Comps are fetched at this radius whatever is asked, so changing the radius costs nothing. */
const FETCH_RADIUS_MILES = 100;
const SOLD_WITHIN_DAYS = 365;

const day = (iso) => (iso ? String(iso).slice(0, 10) : null);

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

export function createRentcastSource(env) {
  const get = (ctx, path, params, ttl = DAY) => {
    const apiKey = env.RENTCAST_API_KEY;
    if (!apiKey) throw new HttpError(503, 'Live data is not configured: RENTCAST_API_KEY is missing.');
    const url = new URL(BASE + path);
    for (const [k, v] of Object.entries(params)) if (v != null) url.searchParams.set(k, String(v));
    return cachedGet(ctx, url.toString(), { 'X-Api-Key': apiKey, accept: 'application/json' }, ttl);
  };

  return {
    name: 'RentCast',

    async getProperty(ctx, address) {
      const records = await get(ctx, '/properties', { address, limit: 1 }, 7 * DAY);
      const r = Array.isArray(records) ? records[0] : null;
      if (!r || r.latitude == null) throw new HttpError(404, 'No property record found for that address.');
      return toProperty(r);
    },

    /** Recorded sales (last 12 months) and active listings around the subject: 2 requests on a cold cache. */
    async getNearby(ctx, subject) {
      const at = { latitude: subject.lat, longitude: subject.lng, radius: FETCH_RADIUS_MILES };
      const [sales, listings] = await Promise.all([
        get(ctx, '/properties', { ...at, saleDateRange: `*:${SOLD_WITHIN_DAYS}`, limit: 200 }),
        get(ctx, '/listings/sale', { ...at, status: 'Active', limit: 200 }),
      ]);
      const out = [];
      for (const r of sales ?? []) {
        if (r.lastSalePrice && r.latitude != null) out.push(toProperty(r, { status: 'sold', price: r.lastSalePrice, date: day(r.lastSaleDate) }));
      }
      for (const r of listings ?? []) {
        if (r.price && r.latitude != null) out.push(toProperty(r, { status: 'active', price: r.price, date: day(r.listedDate) }));
      }
      return out;
    },
  };
}
