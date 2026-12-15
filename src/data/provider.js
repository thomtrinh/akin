// Data provider. The UI only talks to these three functions, so swapping the
// data source means changing this file and the server, not the components.
//
// VITE_DATA_SOURCE=sample (default): invented properties in sampleProperties.js.
// VITE_DATA_SOURCE=live: calls this app's own /api routes (functions/api/*),
//   which hold the RentCast key server-side. No API key is ever in this bundle.
//
// Property shape:
// { id, address: { line, city, state, zip }, lat, lng, type,
//   status: 'sold' | 'active' | 'pending' | 'off-market',
//   price, date, lastSalePrice, lastSaleDate,
//   beds, baths, sqft, lotSqft, yearBuilt, mls, photos: string[] }

export const isLive = import.meta.env.VITE_DATA_SOURCE === 'live';

export const fullAddress = (p) => `${p.address.line}, ${p.address.city}, ${p.address.state} ${p.address.zip}`;

/** Haversine distance in miles. */
export function distanceMiles(a, b) {
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// ---------- live: this app's /api routes ----------

let lastLocation = null; // biases address suggestions toward the area being worked

async function api(path, params) {
  const res = await fetch(`/api/${path}?${new URLSearchParams(params)}`, { headers: { accept: 'application/json' } });
  if (res.status === 401) {
    // Session expired or missing: go to the password page and come back here afterwards.
    window.location.assign(`/__auth/login?next=${encodeURIComponent(location.pathname + location.search)}`);
    return new Promise(() => {});
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status})`);
  return body;
}

const live = {
  searchAddresses(query) {
    const params = { q: query.trim() };
    if (lastLocation) Object.assign(params, { lat: lastLocation.lat.toFixed(3), lng: lastLocation.lng.toFixed(3) });
    return api('search', params);
  },
  getProperty(id) {
    // Shared so a parallel getComparables waits for it: the server then finds the
    // subject in its cache instead of paying RentCast for it twice.
    if (!subjectRequests.has(id)) {
      const req = api('property', { id }).then((p) => {
        lastLocation = { lat: p.lat, lng: p.lng };
        return p;
      });
      req.catch(() => subjectRequests.delete(id));
      subjectRequests.set(id, req);
    }
    return subjectRequests.get(id);
  },
  async getComparables(id, { radiusMiles = 1, limit = 12 } = {}) {
    await live.getProperty(id);
    return api('comps', { id, radius: radiusMiles, limit });
  },
};
const subjectRequests = new Map();

// ---------- sample data ----------

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const loadSample = () => import('./sampleProperties.js').then((m) => m.sampleProperties);

const sample = {
  /** Autocomplete suggestions: [{ id, line, sub }] */
  async searchAddresses(query) {
    const all = await loadSample();
    await delay(120);
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return all
      .filter((p) => fullAddress(p).toLowerCase().includes(q))
      .slice(0, 6)
      .map((p) => ({ id: p.id, line: p.address.line, sub: `${p.address.city}, ${p.address.state} ${p.address.zip}` }));
  },
  async getProperty(id) {
    const all = await loadSample();
    await delay(150);
    return all.find((p) => p.id === id) ?? null;
  },
  /** Nearby properties with a known price (sold, active, pending), closest first. */
  async getComparables(id, { radiusMiles = 1, limit = 12 } = {}) {
    const all = await loadSample();
    await delay(250);
    const subject = all.find((p) => p.id === id);
    if (!subject) return [];
    return all
      .filter((p) => p.id !== id && p.price != null)
      .map((p) => ({ ...p, distance: distanceMiles(subject, p) }))
      .filter((p) => p.distance <= radiusMiles)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, limit);
  },
};

const source = isLive ? live : sample;

export const searchAddresses = (query) => source.searchAddresses(query);
export const getProperty = (id) => source.getProperty(id);
export const getComparables = (id, opts) => source.getComparables(id, opts);
