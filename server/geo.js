// Distances and areas on the map.

const EARTH_MILES = 3958.8;
const toRad = (d) => (d * Math.PI) / 180;

/** Great-circle distance in miles between two { lat, lng } points. */
export function distanceMiles(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_MILES * Math.asin(Math.sqrt(h));
}

/** The latitude/longitude box that contains every point within `miles` of `center`. */
export function boundingBox(center, miles) {
  const dLat = (miles / EARTH_MILES) * (180 / Math.PI);
  const dLng = dLat / Math.max(Math.cos(toRad(center.lat)), 0.01);
  const r = (v) => Math.round(v * 1e5) / 1e5; // ~1 m: keeps request URLs (and so cache keys) stable
  return {
    minLat: r(center.lat - dLat), maxLat: r(center.lat + dLat),
    minLng: r(center.lng - dLng), maxLng: r(center.lng + dLng),
  };
}
