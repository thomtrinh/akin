import { HttpError, MAX_RADIUS_MILES, getComparables, json, route } from '../../server/data.js';

// GET /api/comps?id=4512 J St, Sacramento, CA 95819&radius=1&limit=12
export const onRequestGet = route(async (ctx) => {
  const url = new URL(ctx.request.url);
  const radiusMiles = Number(url.searchParams.get('radius') ?? 1);
  const limit = Number(url.searchParams.get('limit') ?? 12);
  if (!(radiusMiles > 0 && radiusMiles <= MAX_RADIUS_MILES)) throw new HttpError(400, `radius must be between 0 and ${MAX_RADIUS_MILES}.`);
  if (!(Number.isInteger(limit) && limit >= 1 && limit <= 50)) throw new HttpError(400, 'limit must be 1–50.');
  return json(await getComparables(ctx, url.searchParams.get('id'), { radiusMiles, limit }), 200, 3600);
});
