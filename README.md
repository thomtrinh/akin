# Akin

Real estate comps prototype, currently running on sample data. React + Vite front end, Cloudflare Pages Functions API.

## Data sources

| What | Source | Cost |
|---|---|---|
| Address autocomplete | [Photon](https://photon.komoot.io) (OpenStreetMap), no key | Free, fair use |
| Property details, recorded sales (last 12 months) | RentCast `/properties` (public records) | Not in use. Needs a card on file; 50 requests/month, then $0.20 each |
| Active listings | RentCast `/listings/sale` | Same quota |

A new address costs 3 RentCast requests (subject, sales, listings). Repeat lookups and radius
changes are served from the Cloudflare edge cache. Comps are always fetched at 2 mi and trimmed.

The RentCast key exists only as a server-side secret. The browser calls `/api/*` on this site.

## Password

`functions/_middleware.js` puts the whole site (pages and `/api`) behind one shared password,
the `DEMO_PASSWORD` secret. Signing in sets a 30-day HttpOnly cookie. Changing the secret
signs everyone out. If the secret is missing, the site refuses all requests. Sign out at `/__auth/logout`.

## Develop

```sh
npm install
npm run dev                 # sample data, http://localhost:5173
```

Live data locally:

```sh
cp .dev.vars.example .dev.vars          # add RENTCAST_API_KEY and DEMO_PASSWORD
echo VITE_DATA_SOURCE=live > .env.local
npm run dev:api                         # API on :8788 (rebuild after server changes)
npm run dev                             # second terminal; /api is proxied to :8788
```

Then open http://localhost:5173/__auth/login once to sign in.

## Deploy (Cloudflare Pages)

```sh
npx wrangler login
npm run deploy                          # first run creates the comps-app Pages project
npx wrangler pages secret put DEMO_PASSWORD --project-name comps-app
npm run deploy                          # again, so the secrets take effect
```

Production builds currently use sample data (`.env.production`). To switch to live data, set
`VITE_DATA_SOURCE=live` there and add the `RENTCAST_API_KEY` secret. Add the custom domain
demo.thomastrinh.dev under the Pages project's Custom domains.

## Code map

- `src/data/provider.js`: the only data entry point for components (sample or live).
- `functions/api/{search,property,comps}.js`: API routes.
- `server/data.js`: Photon and RentCast calls, caching, mapping to the app's property format.
