import { getProperty, json, route } from '../../server/data.js';

// GET /api/property?id=4512 J St, Sacramento, CA 95819
export const onRequestGet = route(async (ctx) => {
  const id = new URL(ctx.request.url).searchParams.get('id');
  return json(await getProperty(ctx, id), 200, 3600);
});
