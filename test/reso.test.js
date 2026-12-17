import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compsFilter, createResoSource, toProperty } from '../server/sources/reso.js';
import bridge from '../server/sources/platforms/bridge.js';
import { boundingBox, distanceMiles } from '../server/geo.js';

const closed = {
  ListingKey: 'K1', ListingId: '226004812', StandardStatus: 'Closed',
  StreetNumber: '4512', StreetDirPrefix: 'N', StreetName: 'Bay Shore', StreetSuffix: 'Dr', UnitNumber: '#2',
  City: 'Naples', StateOrProvince: 'FL', PostalCode: '34102-1234', Latitude: 26.14, Longitude: -81.79,
  ListPrice: 1250000, ClosePrice: 1185000, CloseDate: '2026-10-02', OnMarketDate: '2026-08-01',
  PropertyType: 'Residential', PropertySubType: 'Single Family Residence', BedroomsTotal: 3,
  BathroomsFull: 2, BathroomsHalf: 1, LivingArea: 1910, LotSizeAcres: 0.25, YearBuilt: 1986,
  Media: [
    { MediaURL: 'https://x/2.jpg', Order: 2, MediaCategory: 'Photo' },
    { MediaURL: 'https://x/plan.pdf', Order: 0, MediaCategory: 'Document' },
    { MediaURL: 'https://x/1.jpg', Order: 1, MediaCategory: 'Photo' },
  ],
};

test('maps a closed RESO listing to the app property shape', () => {
  const p = toProperty(closed, 'SWFLA MLS');
  assert.deepEqual(p.address, { line: '4512 N Bay Shore Dr #2', city: 'Naples', state: 'FL', zip: '34102' });
  assert.equal(p.id, '4512 N Bay Shore Dr #2, Naples, FL 34102');
  assert.equal(p.status, 'sold');
  assert.equal(p.price, 1185000);
  assert.equal(p.date, '2026-10-02');
  assert.equal(p.lastSalePrice, 1185000);
  assert.equal(p.baths, 2.5);
  assert.equal(p.lotSqft, 10890);
  assert.equal(p.type, 'Single Family Residence');
  assert.equal(p.mls, '226004812');
  assert.deepEqual(p.photos, ['https://x/1.jpg', 'https://x/2.jpg']);
  assert.equal(p.source, 'SWFLA MLS');
});

test('maps active and pending listings with list price and listing date', () => {
  const a = toProperty({ ...closed, StandardStatus: 'Active', ClosePrice: null, CloseDate: null }, 'x');
  assert.equal(a.status, 'active');
  assert.equal(a.price, 1250000);
  assert.equal(a.date, '2026-08-01');
  assert.equal(a.lastSalePrice, null);
  assert.equal(toProperty({ ...closed, StandardStatus: 'Active Under Contract' }, 'x').status, 'pending');
});

test('falls back to UnparsedAddress and skips records without an address or location', () => {
  const r = { ...closed, StreetNumber: null, StreetName: null, UnparsedAddress: '9 Elm St, Naples FL 34102' };
  assert.equal(toProperty(r, 'x').address.line, '9 Elm St');
  assert.equal(toProperty({ ...closed, Latitude: null }, 'x'), null);
  assert.equal(toProperty({ ...closed, City: null }, 'x'), null);
});

test('comps filter: sold in the last year or for sale, inside the box, residential only', () => {
  const f = compsFilter({ minLat: 1, maxLat: 2, minLng: -3, maxLng: -2 }, ['Residential'], new Date('2026-12-16T12:00:00Z'));
  assert.match(f, /\(StandardStatus eq 'Closed' and CloseDate ge 2025-12-16\)/);
  assert.match(f, /StandardStatus eq 'Active'/);
  assert.match(f, /StandardStatus eq 'Pending'/);
  assert.match(f, /Latitude ge 1 and Latitude le 2 and Longitude ge -3 and Longitude le -2/);
  assert.match(f, /\(PropertyType eq 'Residential'\)$/);
  assert.doesNotMatch(compsFilter({ minLat: 1, maxLat: 2, minLng: -3, maxLng: -2 }, []), /PropertyType/);
});

test('bounding box contains the whole circle', () => {
  const c = { lat: 26.14, lng: -81.79 };
  const b = boundingBox(c, 2);
  assert.ok(distanceMiles(c, { lat: b.maxLat, lng: c.lng }) >= 1.99);
  assert.ok(distanceMiles(c, { lat: c.lat, lng: b.maxLng }) >= 1.99);
});

/** A fake MLS: homes on a grid around the subject; answers box filters like the real API, 200 per page. */
function fakeMls(n, spacingMiles) {
  const homes = [];
  const side = Math.ceil(Math.sqrt(n));
  for (let i = 0; i < n; i++) {
    const dx = (i % side) - side / 2, dy = Math.floor(i / side) - side / 2;
    homes.push({
      ...closed, ListingKey: `K${i}`, ListingId: `K${i}`, StreetNumber: String(100 + i), UnitNumber: null, StandardStatus: 'Active', Media: [],
      Latitude: 26.14 + (dy * spacingMiles) / 69, Longitude: -81.79 + (dx * spacingMiles) / 62,
    });
  }
  const calls = [];
  const get = async (_ctx, url) => {
    calls.push(url);
    const u = new URL(url);
    const f = u.searchParams.get('$filter') ?? '';
    const nums = (k, op) => Number(f.match(new RegExp(`${k} ${op} (-?[\\d.]+)`))[1]);
    const box = { a: nums('Latitude', 'ge'), b: nums('Latitude', 'le'), c: nums('Longitude', 'ge'), d: nums('Longitude', 'le') };
    const all = homes.filter((h) => h.Latitude >= box.a && h.Latitude <= box.b && h.Longitude >= box.c && h.Longitude <= box.d);
    const skip = Number(u.searchParams.get('skip') ?? 0);
    const value = all.slice(skip, skip + 200);
    const next = skip + 200 < all.length ? (() => { const v = new URL(url); v.searchParams.set('skip', String(skip + 200)); return v.toString(); })() : undefined;
    return { value, '@odata.count': all.length, '@odata.nextLink': next };
  };
  return { get, calls, homes };
}

/** The true nearest `k` homes, by brute force, as listing keys. */
const trueNearest = (homes, k) => homes
  .map((h) => ({ k: h.ListingKey, d: distanceMiles(subject, { lat: h.Latitude, lng: h.Longitude }) }))
  .sort((a, b) => a.d - b.d).slice(0, k).map((x) => x.k);
const keysOf = (found) => new Set(found.map((p) => p.mls));

const env = { MLS_DATASET: 'test', BRIDGE_SERVER_TOKEN: 't', MLS_PROPERTY_TYPES: 'any' };
const subject = { id: 'x', lat: 26.14, lng: -81.79 };
const nearest = (found, k) => found.map((p) => distanceMiles(subject, p)).sort((a, b) => a - b).slice(0, k);

test('widens the search until the nearest homes are found', async () => {
  const mls = fakeMls(400, 0.5); // sparse: 0.5 mi apart
  const src = createResoSource(bridge, env, { get: mls.get });
  const found = await src.getNearby({}, subject, { radiusMiles: 100, limit: 50 });
  const inside = found.filter((p) => distanceMiles(subject, p) <= 2.5);
  assert.ok(found.length >= 51, `found ${found.length}`);
  // every home within the radius it stopped at was returned
  assert.ok(inside.length >= 50);
  assert.ok(mls.calls.length <= 12, `calls ${mls.calls.length}`);
  const got = keysOf(found);
  for (const k of trueNearest(mls.homes, 50)) assert.ok(got.has(k), `missed ${k}`);
});

test('narrows the search in a dense area instead of reading everything', async () => {
  const mls = fakeMls(10000, 0.02); // dense: 10,000 homes about 2 mi across
  const src = createResoSource(bridge, env, { get: mls.get });
  const found = await src.getNearby({}, subject, { radiusMiles: 100, limit: 50 });
  assert.ok(found.length >= 51 && found.length <= 1000, `found ${found.length}`);
  const d = nearest(found, 50);
  assert.ok(d[49] < 0.2, `50th nearest at ${d[49]} mi`);
  const got = keysOf(found);
  for (const k of trueNearest(mls.homes, 50)) assert.ok(got.has(k), `missed ${k}`);
});

test('asks Bridge with the token in a header and photos in $select', async () => {
  const urls = [], hdrs = [];
  const get = async (_c, url, headers) => { urls.push(url); hdrs.push(headers); return { value: [] }; };
  const src = createResoSource(bridge, env, { get });
  await src.getNearby({}, subject, { radiusMiles: 1, limit: 5 });
  assert.match(urls[0], /^https:\/\/api\.bridgedataoutput\.com\/api\/v2\/OData\/test\/Property\?\$select=/);
  assert.match(decodeURIComponent(urls[0]), /,Media&/);
  assert.doesNotMatch(urls[0], /\+/);
  assert.equal(hdrs[0].Authorization, 'Bearer t');
  assert.doesNotMatch(urls[0], /t&|token/i);
});

test('missing settings give a clear 503', async () => {
  const src = createResoSource(bridge, { MLS_DATASET: 'test' }, { get: async () => ({}) });
  await assert.rejects(src.getNearby({}, subject, { radiusMiles: 1, limit: 5 }), (e) => e.status === 503 && /BRIDGE_SERVER_TOKEN/.test(e.message));
});

test('subject: newest listing of the house, with its last sale', async () => {
  const rows = [
    { ...closed, CloseDate: '2019-05-01', ClosePrice: 700000 },
    { ...closed, StandardStatus: 'Active', ListPrice: 1300000, OnMarketDate: '2026-11-20', CloseDate: null, ClosePrice: null },
    { ...closed, CloseDate: '2023-03-01', ClosePrice: 950000 },
    { ...closed, StreetName: 'Gulf Shore' }, // same number and ZIP, other street
  ];
  const src = createResoSource(bridge, env, { get: async () => ({ value: rows }) });
  const p = await src.getProperty({}, '4512 North Bay Shore Drive #2, Naples, FL 34102');
  assert.equal(p.id, '4512 North Bay Shore Drive #2, Naples, FL 34102');
  assert.equal(p.status, 'active');
  assert.equal(p.price, 1300000);
  assert.equal(p.lastSalePrice, 950000);
  assert.equal(p.lastSaleDate, '2023-03-01');
});

test('subject sold most recently: shown as off-market with that sale', async () => {
  const src = createResoSource(bridge, env, { get: async () => ({ value: [closed] }) });
  const p = await src.getProperty({}, '4512 N Bay Shore Dr #2, Naples, FL 34102');
  assert.equal(p.status, 'off-market');
  assert.equal(p.price, null);
  assert.equal(p.lastSalePrice, 1185000);
});
