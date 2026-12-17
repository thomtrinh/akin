// A data source for any MLS that offers the RESO Web API: the industry-standard OData API that
// Bridge, Trestle, MLS Grid, Spark and most MLSs provide. Everything RESO-standard lives here;
// what differs per platform (address, sign-in, page size, how photos come back) is a small
// platform file in ./platforms.
//
// Settings (environment):
//   MLS_PLATFORM        which platform file to use (default "bridge")
//   MLS_DATASET         the MLS's dataset id on that platform, e.g. "test_sd" (Bridge's test data)
//   MLS_PROPERTY_TYPES  RESO PropertyType values to use as comps, comma separated
//                       (default "Residential"; "any" for no filter, needed for the test datasets)
//   MLS_NAME            the name shown as the data source (default: the platform's name)
//   plus the platform's secret, e.g. BRIDGE_SERVER_TOKEN

import { cachedGet, DAY, HttpError } from '../http.js';
import { addressId, parseAddress, streetKey } from '../address.js';
import { boundingBox, distanceMiles } from '../geo.js';
import { geocode } from '../geocode.js';

/** RESO StandardStatus → the app's status. Anything else (Expired, Withdrawn, Canceled...) isn't a comp. */
export const STATUS = { Closed: 'sold', Active: 'active', 'Active Under Contract': 'pending', Pending: 'pending' };
const SOLD_WITHIN_DAYS = 365;

/** Comps search: start this close, widen until the nearest `limit` homes are found. */
const START_RADIUS_MILES = 1;
/** Most records read for one comps search; a denser area narrows the search instead. */
const MAX_RECORDS = 1000;
const MAX_ROUNDS = 6;
const TTL = DAY / 4; // listings change during the day

/** The RESO fields the app uses. */
export const FIELDS = [
  'ListingKey', 'ListingId', 'StandardStatus',
  'UnparsedAddress', 'StreetNumber', 'StreetDirPrefix', 'StreetName', 'StreetSuffix', 'StreetDirSuffix', 'UnitNumber',
  'City', 'StateOrProvince', 'PostalCode', 'Latitude', 'Longitude',
  'ListPrice', 'ClosePrice', 'CloseDate', 'OnMarketDate', 'ListingContractDate',
  'PropertyType', 'PropertySubType', 'BedroomsTotal', 'BathroomsTotalInteger', 'BathroomsTotalDecimal',
  'BathroomsFull', 'BathroomsHalf', 'LivingArea', 'LotSizeSquareFeet', 'LotSizeAcres', 'YearBuilt',
];

const day = (v) => (v ? String(v).slice(0, 10) : null);
const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : +v);
const quote = (s) => `'${String(s).replace(/'/g, "''")}'`; // an OData string literal

/** The street part of a listing's address: "4512 N Bay Shore Dr", without the unit. */
const streetOf = (r) => [r.StreetDirPrefix, r.StreetName, r.StreetSuffix, r.StreetDirSuffix].filter(Boolean).join(' ');
const unitOf = (r) => (r.UnitNumber ? String(r.UnitNumber).replace(/^(#|apt\.?|unit|ste\.?|suite)\s*/i, '').trim() || null : null);

function addressOf(r) {
  let line;
  if (r.StreetNumber && r.StreetName) {
    const unit = unitOf(r);
    line = `${r.StreetNumber} ${streetOf(r)}${unit ? ` #${unit}` : ''}`;
  } else if (r.UnparsedAddress) {
    line = String(r.UnparsedAddress).split(',')[0].trim();
  }
  if (!line || !r.City || !r.StateOrProvince) return null;
  return { line, city: r.City, state: r.StateOrProvince, zip: r.PostalCode ? String(r.PostalCode).slice(0, 5) : null };
}

function photosOf(r) {
  return (r.Media ?? [])
    .filter((m) => m?.MediaURL && (!m.MediaCategory || /photo/i.test(m.MediaCategory)))
    .sort((a, b) => (a.Order ?? 0) - (b.Order ?? 0))
    .map((m) => m.MediaURL)
    .slice(0, 25);
}

function bathsOf(r) {
  if (r.BathroomsFull != null) return num(r.BathroomsFull) + 0.5 * (num(r.BathroomsHalf) ?? 0);
  return num(r.BathroomsTotalDecimal) ?? num(r.BathroomsTotalInteger);
}

/** Maps a RESO Property record to the app's property shape (see src/data/provider.js), or null if it has no usable address. */
export function toProperty(r, sourceName) {
  const address = addressOf(r);
  const lat = num(r.Latitude), lng = num(r.Longitude);
  if (!address || lat === null || lng === null) return null;
  const status = STATUS[r.StandardStatus] ?? 'off-market';
  const sold = status === 'sold';
  return {
    id: addressId(address),
    address,
    lat,
    lng,
    type: r.PropertySubType ?? r.PropertyType ?? null,
    status,
    price: sold ? num(r.ClosePrice) : status === 'off-market' ? null : num(r.ListPrice),
    date: sold ? day(r.CloseDate) : status === 'off-market' ? null : day(r.OnMarketDate ?? r.ListingContractDate),
    lastSalePrice: sold ? num(r.ClosePrice) : null,
    lastSaleDate: sold ? day(r.CloseDate) : null,
    beds: num(r.BedroomsTotal),
    baths: bathsOf(r),
    sqft: num(r.LivingArea),
    lotSqft: num(r.LotSizeSquareFeet) ?? (num(r.LotSizeAcres) !== null ? Math.round(num(r.LotSizeAcres) * 43560) : null),
    yearBuilt: num(r.YearBuilt),
    mls: r.ListingId ?? r.ListingKey ?? null,
    photos: photosOf(r),
    source: sourceName,
  };
}

/** The listing's most relevant date, for picking the newest of several listings of one house. */
const recordDate = (r) => day(r.CloseDate ?? r.OnMarketDate ?? r.ListingContractDate) ?? '';

/** OData filter for the comps: sold in the last year, or for sale now. */
export function compsFilter(box, propertyTypes, today = new Date()) {
  const since = new Date(today.getTime() - SOLD_WITHIN_DAYS * DAY * 1000).toISOString().slice(0, 10);
  const statuses = [
    `(StandardStatus eq 'Closed' and CloseDate ge ${since})`,
    ...Object.keys(STATUS).filter((s) => s !== 'Closed').map((s) => `StandardStatus eq ${quote(s)}`),
  ];
  const parts = [
    `(${statuses.join(' or ')})`,
    `Latitude ge ${box.minLat} and Latitude le ${box.maxLat} and Longitude ge ${box.minLng} and Longitude le ${box.maxLng}`,
  ];
  if (propertyTypes.length) parts.push(`(${propertyTypes.map((t) => `PropertyType eq ${quote(t)}`).join(' or ')})`);
  return parts.join(' and ');
}

/**
 * Builds the source for one platform. `get(ctx, url, headers, ttl)` fetches JSON; tests pass a fake.
 */
export function createResoSource(platform, env, { get = cachedGet, now = () => new Date() } = {}) {
  const dataset = env.MLS_DATASET;
  const typesSetting = (env.MLS_PROPERTY_TYPES ?? 'Residential').trim();
  const propertyTypes = /^any$/i.test(typesSetting) ? [] : typesSetting.split(',').map((s) => s.trim()).filter(Boolean);
  const sourceName = env.MLS_NAME || platform.name;
  const pageSize = platform.maxPageSize ?? 200;

  function headers() {
    const token = env[platform.secret];
    if (!dataset) throw new HttpError(503, 'Live data is not configured: MLS_DATASET is missing.');
    if (!token) throw new HttpError(503, `Live data is not configured: ${platform.secret} is missing.`);
    return { ...platform.headers(token), accept: 'application/json' };
  }

  /** One page of Property records. Query values are encoded with %20 for spaces, which every OData server reads. */
  function query(ctx, params) {
    const all = { $select: FIELDS.join(','), ...params };
    if (platform.media === 'embedded') all.$select += ',Media';
    else all.$expand = 'Media($select=MediaURL,Order,MediaCategory)';
    const qs = Object.entries(all).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    return get(ctx, `${platform.serviceUrl(dataset)}/Property?${qs}`, headers(), TTL);
  }

  /** Every record matching `filter`, following the server's next-page links, up to `max`. */
  async function queryAll(ctx, filter, max) {
    const first = await query(ctx, { $filter: filter, $top: pageSize });
    const records = [...(first?.value ?? [])];
    const total = first?.['@odata.count'];
    let next = first?.['@odata.nextLink'];
    while (next && records.length < max) {
      const page = await get(ctx, next, headers(), TTL);
      records.push(...(page?.value ?? []));
      next = page?.['@odata.nextLink'];
    }
    return { records, total: Number.isFinite(total) ? total : null, complete: !next };
  }

  return {
    name: sourceName,

    /**
     * The subject: the house's newest MLS listing if it has one (with its last sale), otherwise
     * just the address placed on the map, so comps still work for homes never listed.
     */
    async getProperty(ctx, address) {
      const want = parseAddress(address);
      let rows = [];
      if (want.number && (want.zip || want.city)) {
        const where = [`StreetNumber eq ${quote(want.number)}`];
        where.push(want.zip ? `startswith(PostalCode, ${quote(want.zip)})` : `City eq ${quote(want.city)}`);
        const page = await query(ctx, { $filter: where.join(' and '), $top: 50 });
        const key = streetKey(want.street);
        rows = (page?.value ?? []).filter((r) => streetKey(streetOf(r) || String(r.UnparsedAddress ?? '').split(',')[0].replace(/^\S+\s+/, '')) === key);
        if (want.unit) {
          const sameUnit = rows.filter((r) => (unitOf(r) ?? '').toLowerCase() === want.unit.toLowerCase());
          if (sameUnit.length) rows = sameUnit;
        }
        rows.sort((a, b) => recordDate(b).localeCompare(recordDate(a)));
      }

      const newest = rows.map((r) => toProperty(r, sourceName)).find(Boolean);
      if (newest) {
        const lastSale = rows.find((r) => r.StandardStatus === 'Closed' && num(r.ClosePrice) !== null);
        const subject = { ...newest, id: address };
        if (lastSale) Object.assign(subject, { lastSalePrice: num(lastSale.ClosePrice), lastSaleDate: day(lastSale.CloseDate) });
        // A sale is history for the subject, not a current price.
        if (subject.status === 'sold') Object.assign(subject, { status: 'off-market', price: null, date: null });
        return subject;
      }

      const at = await geocode(ctx, address);
      if (!at) throw new HttpError(404, 'No property found for that address.');
      return {
        id: address,
        address: { line: address.split(',')[0].trim(), city: want.city, state: want.state, zip: want.zip },
        lat: at.lat, lng: at.lng,
        type: null, status: 'off-market', price: null, date: null, lastSalePrice: null, lastSaleDate: null,
        beds: null, baths: null, sqft: null, lotSqft: null, yearBuilt: null, mls: null, photos: [],
        source: sourceName,
      };
    },

    /**
     * Comps candidates: the nearest `limit` homes sold in the last year or for sale now, within
     * `radiusMiles`. The MLS can't sort by distance, so search a box around the subject, widening
     * it until it holds enough homes, or narrowing it when an area is too dense to read whole.
     */
    async getNearby(ctx, subject, { radiusMiles, limit }) {
      let radius = Math.min(START_RADIUS_MILES, radiusMiles);
      let ceiling = radiusMiles; // never widen past an area already found too dense
      let found = [];
      for (let round = 0; round < MAX_ROUNDS; round++) {
        const filter = compsFilter(boundingBox(subject, radius), propertyTypes, now());
        const { records, total, complete } = await queryAll(ctx, filter, MAX_RECORDS);
        if (!complete && total) {
          radius *= Math.sqrt((MAX_RECORDS * 0.8) / total); // too dense: read a smaller area whole
          ceiling = radius;
          continue;
        }
        found = records.map((r) => toProperty(r, sourceName)).filter(Boolean);
        const inside = found.filter((p) => distanceMiles(subject, p) <= radius).length;
        if (inside >= limit + 1 || radius >= ceiling) break; // +1: the subject may be among them
        const grow = Math.max(2, Math.sqrt((limit + 1) / Math.max(inside, 1)) * 1.3); // homes grow with area
        radius = Math.min(ceiling, radius * grow);
      }
      return found;
    },
  };
}
