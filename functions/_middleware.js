// Shared-password gate for the whole site (pages and /api).
//
// Secrets: DEMO_PASSWORD (required). Changing it signs everyone out.
// A correct password sets an HttpOnly cookie holding an expiry time signed with
// HMAC-SHA256, valid for SESSION_DAYS. Without a valid cookie, pages show the
// sign-in form and /api returns 401. If DEMO_PASSWORD is not set, everything
// is refused, so a missing secret never leaves the site open.

const COOKIE = 'comps_session';
const SESSION_DAYS = 30;
const LOGIN = '/__auth/login';
const LOGOUT = '/__auth/logout';
const enc = new TextEncoder();

async function sign(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(`comps-session:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(mac))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Constant-time comparison of two strings, compared via their SHA-256 digests so length isn't leaked. */
async function safeEqual(a, b) {
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest('SHA-256', enc.encode(s))));
  const u = new Uint8Array(x);
  const v = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}

function readCookie(request, name) {
  const header = request.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

async function hasValidSession(request, secret) {
  const value = readCookie(request, COOKIE);
  if (!value) return false;
  const [exp, mac] = value.split('.');
  if (!exp || !mac || !(Number(exp) > Date.now() / 1000)) return false;
  return safeEqual(mac, await sign(secret, exp));
}

function cookieHeader(request, value, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

/** Only same-site paths, so the form can't be used to redirect people elsewhere. */
function safeNext(next) {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') && !next.startsWith(LOGIN)
    ? next
    : '/';
}

const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function loginPage(next, { error = '', status = 401 } = {}) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Sign in · akin</title>
<link rel="icon" type="image/png" href="/brand/favicon-64.png">
<style>
  :root { color-scheme: light; font-family: "Schibsted Grotesk", system-ui, -apple-system, "Segoe UI", sans-serif; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f4f1ec; color: #18242f; }
  form { width: min(360px, calc(100vw - 48px)); display: grid; gap: 14px; }
  .mark { margin: 0 0 4px; }
  .mark img { display: block; height: 40px; width: auto; }
  h1 { font-size: 26px; line-height: 1.2; margin: 0 0 6px; }
  label { font-size: 14px; font-weight: 600; }
  input { font: inherit; font-size: 16px; padding: 12px 14px; border: 1px solid #c9c3b8; border-radius: 10px; background: #fff; }
  input:focus { outline: 2px solid #18242f; outline-offset: 1px; }
  button { font: inherit; font-weight: 700; font-size: 16px; padding: 12px; border: 0; border-radius: 10px; background: #18242f; color: #fff; cursor: pointer; }
  .error { color: #a3261b; font-size: 14px; margin: 0; }
</style>
</head>
<body>
<form method="post" action="${LOGIN}">
  <p class="mark"><img src="/brand/akin-logo.png" alt="Akin" width="123" height="40"></p>
  <h1>Enter the password to continue</h1>
  ${error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : ''}
  <label for="password">Password</label>
  <input id="password" name="password" type="password" autocomplete="current-password" required autofocus>
  <input type="hidden" name="next" value="${escapeHtml(next)}">
  <button type="submit">Sign in</button>
</form>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });
}

export async function onRequest(ctx) {
  const { request, env } = ctx;
  const url = new URL(request.url);
  const password = env.DEMO_PASSWORD;
  const isApi = url.pathname.startsWith('/api/');

  if (!password) {
    const msg = 'Site is not configured: DEMO_PASSWORD is missing.';
    return isApi
      ? Response.json({ error: msg }, { status: 503 })
      : new Response(msg, { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }

  if (url.pathname === LOGOUT) {
    return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': cookieHeader(request, '', 0) } });
  }

  if (url.pathname === LOGIN) {
    if (request.method === 'POST') {
      const form = await request.formData().catch(() => null);
      const next = safeNext(form?.get('next'));
      const attempt = String(form?.get('password') ?? '');
      if (!(await safeEqual(attempt, password))) {
        await new Promise((r) => setTimeout(r, 750)); // slows down guessing
        return loginPage(next, { error: 'That password isn’t right.' });
      }
      const exp = String(Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400);
      return new Response(null, {
        status: 303,
        headers: { location: next, 'set-cookie': cookieHeader(request, `${exp}.${await sign(password, exp)}`, SESSION_DAYS * 86400) },
      });
    }
    return loginPage(safeNext(url.searchParams.get('next')), { status: 200 });
  }

  // The logo and tab icons are shown on the sign-in page, so they load without a session.
  if (url.pathname.startsWith('/brand/') && request.method === 'GET') return ctx.next();

  if (await hasValidSession(request, password)) {
    const res = await ctx.next();
    const out = new Response(res.body, res);
    out.headers.set('x-robots-tag', 'noindex');
    return out;
  }

  if (isApi) return Response.json({ error: 'Sign-in required.' }, { status: 401 });
  return loginPage(url.pathname + url.search);
}
