import { HttpError, json, route, searchAddresses } from '../../server/data.js';

// GET /api/search?q=4512 J St&lat=38.57&lng=-121.45
export const onRequestGet = route(async (ctx) => {
  const url = new URL(ctx.request.url);
  const q = (url.searchParams.get('q') ?? '').trim();
  if (q.length < 3) return json([]);
  if (q.length > 200) throw new HttpError(400, 'Query too long.');
  const lat = Number(url.searchParams.get('lat'));
  const lng = Number(url.searchParams.get('lng'));
  const near = url.searchParams.has('lat') && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  return json(await searchAddresses(ctx, q, near), 200, 300);
});
