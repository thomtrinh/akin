// HTTP helpers shared by the /api routes and the data sources.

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

/**
 * GET JSON with an edge cache keyed on the URL. Secrets go in headers, never in the URL, so the
 * key is safe to cache on. A 404 upstream returns null.
 */
export async function cachedGet(ctx, url, headers, ttl) {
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

export const DAY = 86400;
