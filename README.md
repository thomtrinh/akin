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

## Planned

**Link your MLS account.** Let each user connect their own MLS account to Akin, so comps come from
their local MLS feed instead of one shared source. This needs:

- per-user accounts, plus a database to store each user's MLS link and access token
  (Cloudflare D1 fits the current stack);
- an MLS data license and API access (RESO Web API) for each MLS supported;
- a provider in `server/data.js` that reads from the user's linked MLS.

Not started. Live data from a single MLS feed comes first.

## Code map

- `src/data/provider.js`: the only data entry point for components (sample or live).
- `functions/api/{search,property,comps}.js`: API routes.
- `server/data.js`: Photon and RentCast calls, caching, mapping to the app's property format.
