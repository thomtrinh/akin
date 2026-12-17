// Picks the property data source from the environment.
//
//   DATA_PROVIDER=rentcast (default)  public records and listings from RentCast
//   DATA_PROVIDER=mls                 an MLS feed over the RESO Web API; see ./reso.js for its settings
//
// Adding an MLS on a platform already listed in PLATFORMS needs only settings (MLS_DATASET and
// the platform's secret). Adding a new platform (e.g. Trestle, MLS Grid, Spark) means one small
// file in ./platforms like bridge.js, registered below.

import { HttpError } from '../http.js';
import { createRentcastSource } from './rentcast.js';
import { createResoSource } from './reso.js';
import bridge from './platforms/bridge.js';

export const PLATFORMS = { bridge };

const SOURCES = {
  rentcast: (env) => createRentcastSource(env),
  mls: (env) => {
    const key = (env.MLS_PLATFORM || 'bridge').toLowerCase();
    const platform = PLATFORMS[key];
    if (!platform) throw new HttpError(503, `Live data is not configured: unknown MLS_PLATFORM "${key}".`);
    return createResoSource(platform, env);
  },
};

export function sourceFor(env = {}) {
  const key = (env.DATA_PROVIDER || 'rentcast').toLowerCase();
  const make = SOURCES[key];
  if (!make) throw new HttpError(503, `Live data is not configured: unknown DATA_PROVIDER "${key}".`);
  return make(env);
}
