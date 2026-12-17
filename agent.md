# Akin development guide

The shared guide for the user and the coding agent: the user's preferences, the project's state,
and every infrastructure problem already solved. Read it at the start of every session in this
repo, then `README.md`. Keep it current: when something here changes, update this file.
Everything described is on `main` (last landing commit `ed43949`) unless noted.

## 1. Where things stand

| Area | Status |
|---|---|
| Landing page | Done and live on `main`. Suburb street animation, see section 4. |
| Results page | Works on sample data. Area metrics row: Avg. price / sq ft works; Match quality and Market value show "Coming soon". |
| Live data | **Waiting on NABOR.** Bridge API keys work but reach only Bridge's test datasets. Data access to "Naples Area Board of REALTORS®" was requested in Bridge on 2026-12-16; the broker must sign the license agreement once it arrives. See section 5. |
| Tab title | `Akin` (final for now). |

## 2. Working rules (from the user)

- **Contributors: the ONLY contributor shown in git and on GitHub is the user's `thomtrinh`
  account.** Not Claude, not `TTrinh-ASPG` / `thomas.trinh@aspg.com`, nobody else. This repo's
  local git config sets the identity below; check `git config user.email` before every commit.
  If a commit goes out with any other author, committer or trailer, amend it and (after asking)
  force-push with `--force-with-lease`.
- **Commits:** author and committer are `thomtrinh <37763330+thomtrinh@users.noreply.github.com>`.
  **No `Co-Authored-By`, `Claude-Session` or other AI trailers**, anywhere, on any branch. The
  history was rewritten once to remove them; don't reintroduce them.
- **Branches:** work on a branch (e.g. `claude/landing-runner`); push to `main` only when the user
  says so. No pull requests unless asked.
- **No model names** in commits, code or docs.
- **Reply style ("ADHD mode")**, until the user says "stop adhd mode" or "normal mode": lead with
  the next action; numbered steps for multi-step work; end with one concrete next action that takes
  under 2 minutes; restate where things stand; concrete time estimates; show wins plainly; no
  preamble, recap or closing pleasantries; matter-of-fact about errors.
- **Propose before implementing** when the user asks for options (names, titles, designs).
- **Privacy:** never put the user's personal details in requests to outside services.
- **Keep this handbook current, without being asked:** whenever an infrastructure problem (git,
  GitHub, credentials, Cloudflare, build, deploy, local tooling) comes up and gets solved, add it
  to section 7 (symptom, cause, fix) and push the update with the work. Also record new user
  preferences in this section.

## 3. Project basics

- React 18 + Vite 5 front end; Cloudflare Pages + Pages Functions API (`functions/api/*`,
  shared code in `server/data.js`).
- **Deploys:** the Cloudflare Pages project `akin` is connected to GitHub and builds **every push
  to `main`** automatically; production is **https://akin-1d2.pages.dev** (behind the site
  password). Pushing to `main` is the deploy: don't run `npm run deploy`. Each push gets a
  "Cloudflare Pages" check on its commit with a preview URL (see section 7 for how to read it).
- `functions/_middleware.js`: the whole site sits behind one shared password (to be replaced by
  real sign-in later).
- `src/data/provider.js` is the only data entry point for components.
  `VITE_DATA_SOURCE=sample` (current, set in `.env.production`) uses `src/data/sampleProperties.js`;
  `live` calls `/api/*`. On the server, `DATA_PROVIDER` picks the source: `rentcast` (default; key
  not set, not in use) or `mls` (RESO Web API, Bridge first). Layout and how to add an MLS: README
  "Code map" and "Adding an MLS". **Design rule (user):** new MLS APIs must plug in as settings or one
  small platform file in `server/sources/platforms/`; keep RESO logic shared in `reso.js`.
- Tests: `npm test` (Node's built-in runner, files in `test/`, no network).
- Run locally: `npm install`, then `npx vite` (port 5173).

## 4. Landing page (what the user chose, so don't undo it)

Files: `src/components/LandingSuburb.jsx` (component), `suburbArt.jsx` (all drawing, camera,
`frame(t)`), `suburbWorker.js` + `workerShim.js` (paints the moving layer off the main thread),
`svgCanvas.js` (draws SVG-style JSX onto a canvas), `sceneMath.js` (helpers), CSS in
`src/landing-scenes.css`.

- **How it renders:** static backdrop is an SVG drawn once; the moving street is painted onto a
  canvas by a worker (`transferControlToOffscreen`), with a fallback to painting on the page if the
  worker fails; price tags have their own small canvas so the sky-corner mask never dims them.
  Main thread ~0.5 ms/frame, 60 fps.
- **Camera:** looks down the street from above, "shift lens" projection (`proj` in `suburbArt.jsx`)
  so walls stay upright. Moves at `SPEED = 8.5` m/s.
- **Look the user approved:** suburban street with curbs, sidewalks, driveways, forest-green smooth
  lawn (no stripes), white picket fences along the sidewalk and lot lines, mailboxes pointing at
  the street with red flags, sunset-orange sun that sets behind the horizon, sky = page background
  with only the top corners fading.
- **Houses:** 8, traditional gable roofs (main block and garage, ridge along the street), only
  oak-colored wood and darker stains (`WOOD` table: oak → espresso). No light/beige woods, no
  house shadows, no fade as houses approach (they fade in only far away). Each house stays on
  screen until the camera has passed it and slides out the side; a lot moves to the far end only
  once its fence is out of the picture (`PASSED = -7`).
- **Performance:** parts of a passing house that are out of the picture are skipped (`show` in
  `House`) and fences are cut at the bottom edge, so adding the passing houses lowered the work
  per frame. Any change must not add drawing work; measure before and after.
- **Scan:** clearly visible: a red line with a glow sweeps the house top to bottom, leaving a
  strong red tint, and the house is outlined in red. Then a price tag pops in: Akin red
  (`#d42a3c`), price only, centred above the roof ridge.
- **Price tags:** once a tag appears it stays until its house leaves the picture. It is held below
  the top edge and leaves by the side along with its house.
- **Removed on request:** the runner and the laser (too video-game-like).
- **Size and layout:** beside the pitch (screens over 900 px) the picture fills its column. The
  columns are `minmax(0, 1fr) minmax(0, 1.15fr)` in `.landing` (`src/App.css`), the content is at
  most 1360 px wide and centred. The search side must stay the first thing seen: the user found a
  larger picture took over the page, and a narrower gap looked awkward. Elsewhere `.scene--stack`
  is `min(80%, 700px)`; tags are scaled (`TAG_SIZE`) to keep their on-screen size. **Hidden on phones** (≤700 px): `useIsPhone()` in `Landing.jsx` doesn't mount it.
- **Headline:** "See how homes / *akin* to yours / are priced." ("akin" in red); subheading
  "Competitive pricing for agents, brokers, and realtors."
- Old prototype scenes (radar, side, iso, neon, runner-*, blend-*) stay in the code by the user's
  choice; reachable only by URL hash.
- Preview artifact (built from the branch): https://claude.ai/artifact/9PRiLiQMCK1E4cc8VsrSMT

## 5. Live data: the plan and the next steps

**Decision:** use the MLS feed as the single API for everything (photos, prices, beds/baths,
listings, sold data). A free nationwide API doesn't exist; county records and paid vendors were
considered and set aside for now.

**Facts found so far:**
- The user's market is Naples, FL. The board is **NABOR**; the MLS behind it is **SWFLA MLS**
  (Southwest Florida MLS).
- SWFLA MLS data is licensed through **Bridge Interactive** (RESO Web API). The NABOR portal has
  a BRIDGE tile; only the office's **designated broker** can sign in first (an agent's login gets
  "Your broker must sign in before we can create your account").
- The broker has now signed in to Bridge.
- **Bridge application "Akin" exists** (user's login, An Trinh). Under API Access it has a client
  ID, client secret, server token and browser token. Only the **server token** is used, kept in
  `.dev.vars` as `BRIDGE_SERVER_TOKEN` locally (git-ignored) and as a Cloudflare Pages secret later.
- **Tested 2026-12-16:** the server token works (`Authorization: Bearer <token>`), but
  `GET https://api.bridgedataoutput.com/api/v2/OData/DataSystem` lists only Bridge's test datasets:
  `test`, `test_sd` (San Diego), `test_sf` (San Francisco), each with Property, Member, Office,
  OpenHouse, Media and Lookup. Build and test the provider against these until NABOR approves.
- **Requested 2026-12-16:** in Bridge, Data Access → Request Data Access → "Naples Area Board of
  REALTORS®" → Apply, with the user's MLS member ID. Applying sends a request only; the feed type,
  fees and terms come in the license agreement, which the broker of record signs. Status shows
  under Data Access / Agreements.
- **Fee reference (not ours):** CCOR in Bonita Springs, which also licenses SWFLAMLS through Bridge,
  publishes IDX fees of $300 setup plus $144/quarter for 1–2 agents, up to $1,208/quarter for 11+
  (coconutcoastrealtors.org/idx-info). It lists no Broker Back Office price. NABOR's own terms are
  still unknown.
- **To do:** the server token was printed into a chat once by mistake; regenerate it in Bridge
  (API Access) and update `.dev.vars` before going live.
- Florida discloses sale prices, so sold data isn't restricted by state law.
- Fees are not confirmed. Vendor sites quote about $15–25/month for basic IDX; the back-office
  license may cost more.

**Next steps (in order):**
1. **Done 2026-12-16:** access to the NABOR dataset requested in Bridge. Wanted: feed type
   **Broker Back Office** (not IDX), with **Media (photos)**. Purpose: internal pricing and comps
   tool for the brokerage's agents.
2. **Broker:** before accepting, note the fees, and whether the feed may be **queried live** or
   must be **replicated** into our own database. The broker accepts the agreement; the user must
   not accept it for them.
3. **Wait for MLS approval** (days to weeks).
4. **Done:** the Bridge application and its **server token** already exist. In production it goes
   in as a Cloudflare Pages secret, never pasted into chat or committed.
5. **Built 2026-12-16** (branch `claude/bridge-source`): `server/sources/reso.js` +
   `platforms/bridge.js`, tested on Bridge's `test_sd` through the real API routes and pages.
   - Subject: newest MLS listing at that address (by house number + ZIP, street names compared
     loosely), with its last sale; a house never listed is placed on the map with Photon.
   - Comps: sold in the last 12 months or for sale now (Active, Pending, Active Under Contract),
     inside a lat/long box; the box widens from 1 mi until it holds the nearest `limit` homes, or
     narrows when an area has over 1,000. Only `PropertyType eq 'Residential'` by default
     (keeps rentals and land out); set `MLS_PROPERTY_TYPES=any` for the test datasets.
   - Bridge specifics found: max `$top` is 200 (pages via `@odata.nextLink`); photos come inside
     each listing when `Media` is in `$select` (`$expand=Media` is refused); `geo.distance` returns
     nothing, so use lat/long boxes; the test datasets hold only Active listings in made-up places,
     and their photo URLs return 403, so the page shows "No photos found" there.
   - **To go live once NABOR approves:** set Cloudflare Pages variables `DATA_PROVIDER=mls`,
     `MLS_DATASET=<NABOR dataset id from Bridge>`, `MLS_NAME=SWFLA MLS`, secret
     `BRIDGE_SERVER_TOKEN` (regenerated), then `VITE_DATA_SOURCE=live` in `.env.production`.
6. If the license requires replication, add a nightly sync job and a database (Cloudflare D1)
   first.

**Later (noted in README "Planned"):** let each user link their own MLS account so comps come from
their local MLS. Needs per-user accounts and a database. Not started.

**Set aside, with reasons:**
- Signing in to Akin with MLS credentials: MLSs don't share logins with outside apps; dropped for
  now.
- Collier County Property Appraiser bulk files: free, and the terms allow automated downloads, but
  it's one county, no photos or listings, and commercial use wasn't confirmed.
- Nationwide vendors (RentCast, ATTOM, Regrid, Cotality): paid. The user wants one free source;
  RentCast's free tier (50 requests/month, no photos) is the only free fallback.

## 6. Environment notes

- The cloud sessions couldn't reach `collierappraiser.com`, Google Drive or `floridarevenue.com`;
  a session on the user's PC has normal network access.
- If you rebuild the preview artifact: `npx vite build --base=./`, then change `"/brand/` to
  `"./brand/` in the built JS and `index.html`.

## 7. Solved infrastructure issues

Add to this list whenever one is solved: symptom, cause, fix.

- **Claude and a second account showed up as GitHub contributors** (2026-12-15).
  Cause: commits authored with the PC's global git identity (`TTrinh-ASPG <thomas.trinh@aspg.com>`)
  and carrying a `Co-Authored-By: Claude` trailer. Fix: this repo's local git config sets
  `user.name thomtrinh` and `user.email 37763330+thomtrinh@users.noreply.github.com`; the commit
  was amended and force-pushed with `--force-with-lease`. GitHub's Contributors list can take up
  to a day to refresh after history changes.
- **Every push asked which GitHub account to use** (2026-12-15). Cause: Git Credential Manager has
  several GitHub accounts saved. Fix: `git config --local credential.https://github.com.username
  thomtrinh` (local to this clone; a fresh clone needs it again).
- **Checking a deploy** (2026-12-15). `gh` isn't installed on the user's PC and wrangler isn't logged
  in, so neither can be used. Read the deploy result from GitHub's public API instead:
  `curl -s https://api.github.com/repos/thomtrinh/akin/commits/<sha>/check-runs`: the "Cloudflare
  Pages" run gives the conclusion and the preview URL. `akin.pages.dev` is someone else's site,
  not ours.
- **`node --test test/` fails on Windows** with "Cannot find module ...\test" (2026-12-16). Node
  reads the folder as a script. Fix: pass a glob, `node --test "test/*.test.js"`; that's `npm test`.
- **Checking the signed-in pages locally** (2026-12-16). Run `VITE_DATA_SOURCE=live npx vite build`,
  then `npx wrangler pages dev dist --port 8788 --binding DATA_PROVIDER=mls MLS_DATASET=test_sd
  MLS_PROPERTY_TYPES=any DEMO_PASSWORD=<any local password>` (it reads `BRIDGE_SERVER_TOKEN` from
  `.dev.vars`). Sign in with curl (`POST /__auth/login`, field `password`) to call `/api/*`. Headless
  Chrome can't submit the form: set the `comps_session` cookie through the DevTools protocol
  (`--remote-debugging-port`, `Network.setCookie`) before opening the page.
