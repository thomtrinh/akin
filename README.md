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

## Deploy (Cloudflare Pages, from GitHub)

Every push to `main` builds and deploys automatically. One-time setup in the Cloudflare dashboard:

1. **Workers & Pages → Create → Pages → Connect to Git**, pick `thomtrinh/akin`.
   Create it this way, not with `wrangler pages deploy`: a project created by direct upload
   can never be connected to Git afterwards.
2. Project name `akin` (must match `name` in `wrangler.toml`). Production branch `main`.
   Framework preset none; build command `npm run build`; output directory `dist`.
   Node comes from `.node-version`.
3. Before the first build finishes, add the **secret** `DEMO_PASSWORD` under
   Settings → Variables and Secrets (Production and Preview). Without it the site refuses every request.
   Then retry the deployment so it picks the secret up.
4. Custom domains → add `akin.thomastrinh.dev`.

Production builds currently use sample data (`.env.production`). To switch to live data, set
`VITE_DATA_SOURCE=live` there and add the `RENTCAST_API_KEY` secret.

## Work in progress

**Area demographics** is the row of neighborhood metrics on the property card, between the
address and the facts (`src/components/AreaDemographics.jsx`, calculations in
`src/lib/areaDemographics.js`). Open items are marked in the code with `PIN(area-demographics)`;
find them all with `git grep "PIN(area-demographics)"`.

| Metric | Status |
|---|---|
| Avg. price / sq ft | Working: average of the nearby sold homes' price ÷ size. |
| Match quality | Pinned. A grade of how well the nearby homes fit, with a warning when none do. Shows "Coming soon". |
| Market value | Pinned. + / − above or below market vs. similar homes, size-adjusted. Build after real data is connected. Shows "Coming soon". |

The layout and wording of this row are still being iterated on.

## Code map

- `src/data/provider.js`: the only data entry point for components (sample or live).
- `functions/api/{search,property,comps}.js`: API routes.
- `server/data.js`: Photon and RentCast calls, caching, mapping to the app's property format.
