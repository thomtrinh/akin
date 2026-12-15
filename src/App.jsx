import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SearchBar from './components/SearchBar.jsx';
import SubjectPanel from './components/SubjectPanel.jsx';
import CompCard from './components/CompCard.jsx';
import DistanceFilter from './components/DistanceFilter.jsx';
import { getComparables, getProperty, isLive } from './data/provider.js';
import { median, pricePerSqft } from './lib/format.js';
import { mostSimilarId } from './lib/similarity.js';
import { areaDemographics } from './lib/areaDemographics.js';
import { DEFAULT_DISTANCE, DEFAULT_SORT, DISTANCES, MAX_DISTANCE, SORTS, distanceLabel, sortComps } from './lib/compOptions.js';

/**
 * How many nearby homes to fetch, closest first, before the distance filter is applied.
 * PIN(live-data): with real data, 50 closest homes won't reach far at the larger distances
 * (25–100 mi) in a busy area. Fetch again when the distance grows, rather than once at the maximum.
 */
const FETCH_LIMIT = 50;

/**
 * The page's state lives in the URL so a reload or a shared link reopens the same view:
 * ?property=<id>&distance=<miles>&sort=<id>. The URL is always rebuilt whole from the view (never
 * patched), so it can't keep stale values: the landing page is just "/", and distance and sort
 * appear only on a property page, and only when they differ from the defaults.
 */
const HOME = { id: null, distance: DEFAULT_DISTANCE, sort: DEFAULT_SORT };

const readUrl = () => {
  const q = new URLSearchParams(window.location.search);
  const distance = Number(q.get('distance'));
  const sort = q.get('sort');
  return {
    id: q.get('property') || null,
    distance: DISTANCES.includes(distance) ? distance : DEFAULT_DISTANCE,
    sort: SORTS.some((s) => s.id === sort) ? sort : DEFAULT_SORT,
  };
};

/** Reads the URL, ignoring anything unknown or invalid; with no property it's the landing page. */
const viewFromUrl = () => {
  const v = readUrl();
  return v.id ? v : HOME;
};

function urlFor({ id, distance, sort }) {
  const q = new URLSearchParams();
  if (id) {
    q.set('property', id);
    if (distance !== DEFAULT_DISTANCE) q.set('distance', distance);
    if (sort !== DEFAULT_SORT) q.set('sort', sort);
  }
  const s = q.toString();
  return `/${s ? `?${s}` : ''}${window.location.hash}`;
}

/** Shows `view` in the address bar; `push` adds a history entry (changing property), otherwise it replaces. */
function writeUrl(view, push = false) {
  const next = urlFor(view);
  if (next === window.location.pathname + window.location.search + window.location.hash) return;
  window.history[push ? 'pushState' : 'replaceState'](null, '', next);
}

export default function App() {
  const [view, setViewState] = useState(viewFromUrl); // { id, distance, sort }
  const viewRef = useRef(view);
  const { id: subjectId, distance, sort } = view;

  /** Changes the view and the URL together. */
  const go = useCallback((changes, push = false) => {
    const next = { ...viewRef.current, ...changes };
    viewRef.current = next;
    writeUrl(next, push);
    setViewState(next);
  }, []);
  const [searchText, setSearchText] = useState(''); // the address shown in the search box
  const [subject, setSubject] = useState(null);
  const [nearby, setNearby] = useState([]); // every fetched home, before the distance filter
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null); // the comp shown on the map

  // Opening a property adds a browser history entry, so Back works as expected. Switching to another
  // property keeps the chosen distance and sort; going home resets them.
  const openProperty = useCallback(
    (id, line = '') => {
      setSearchText(line);
      go(id ? { id } : HOME, true);
    },
    [go],
  );
  const setDistance = useCallback((d) => go({ distance: d }), [go]);
  const setSort = useCallback((s) => go({ sort: s }), [go]);

  useEffect(() => {
    // Tidy the URL we were opened with (drops unknown or invalid values), then follow Back/Forward.
    writeUrl(viewRef.current);
    const onPop = () => {
      const v = viewFromUrl();
      viewRef.current = v;
      writeUrl(v);
      setViewState(v);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Fetch once per property at the largest distance; changing the distance filter then needs no new request.
  useEffect(() => {
    if (!subjectId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSelectedId(null);
    Promise.all([getProperty(subjectId), getComparables(subjectId, { radiusMiles: MAX_DISTANCE, limit: FETCH_LIMIT })])
      .then(([s, c]) => {
        if (cancelled) return;
        if (!s) throw new Error('Property not found.');
        setSubject(s);
        setSearchText(s.address.line);
        setNearby(c.map((x) => ({ ...x, ppsf: pricePerSqft(x) })));
        setLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        setSubject(null);
        setNearby([]);
        setError(e.message || 'Something went wrong loading this property.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [subjectId]);

  // Within the chosen distance, in the chosen order. The number on each card and map pin is its place in this list.
  const comps = useMemo(() => {
    if (!subject) return [];
    const within = nearby.filter((c) => c.distance <= distance);
    return sortComps(subject, within, sort).map((c, i) => ({ ...c, rank: i + 1 }));
  }, [subject, nearby, distance, sort]);

  const medianPpsf = useMemo(() => median(comps.map((c) => c.ppsf)), [comps]);
  const selected = comps.find((c) => c.id === selectedId) ?? null;
  const demographics = useMemo(() => (subject ? areaDemographics(subject, comps) : null), [subject, comps]);
  const bestMatchId = useMemo(() => (subject ? mostSimilarId(subject, comps) : null), [subject, comps]);

  const toggleSelected = useCallback((id) => setSelectedId((cur) => (cur === id ? null : id)), []);

  if (!subjectId) {
    return (
      <main className="landing">
        <div className="landing__inner">
          <p className="wordmark"><img src="/brand/akin-logo.png" alt="Akin" width="136" height="44" /></p>
          <h1>Which property are you <em>pricing</em>?</h1>
          <p className="landing__lede">See what the neighbors sold for.</p>
          <SearchBar onSelect={openProperty} autoFocus />
          {isLive ? (
            <p className="landing__hint">Type a street address. If it isn’t suggested, type the full address with city and state, then pick “Look up this exact address”.</p>
          ) : (
            <p className="landing__hint">
              Sample data for now. Try <button type="button" className="linklike" onClick={() => openProperty('p01', '4512 J St')}>4512 J St</button> or{' '}
              <button type="button" className="linklike" onClick={() => openProperty('p18', '2018 47th St')}>2018 47th St</button>.
            </p>
          )}
        </div>
      </main>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="wordmark wordmark--small" onClick={() => openProperty(null)} aria-label="Akin home: search another address">
          <img src="/brand/akin-logo.png" alt="" width="99" height="32" />
        </button>
        <div className="topbar__search">
          <SearchBar onSelect={openProperty} size="small" text={searchText} />
          <DistanceFilter miles={distance} onChange={setDistance} />
        </div>
      </header>

      {error ? (
        <div className="loading" role="alert">
          <p>{error}</p>
          <button type="button" className="linklike" onClick={() => openProperty(null)}>Search another address</button>
        </div>
      ) : !subject || loading ? (
        <p className="loading" role="status">Loading property…</p>
      ) : (
        <main className="layout">
          {/* Pinned below the top bar on wide screens while the comps scroll underneath. */}
          <div className="summary">
            <SubjectPanel subject={subject} selected={selected} demographics={demographics} radiusMiles={distance} />
          </div>

          <section className="comps" aria-labelledby="comps-title">
            <div className="comps__head">
              <h2 id="comps-title" aria-live="polite">
                {comps.length} similar propert{comps.length === 1 ? 'y' : 'ies'} within {distanceLabel(distance)}
              </h2>
              <label className="sort">
                <span>Sort by</span>
                <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
                  {SORTS.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </label>
            </div>

            {comps.length ? (
              <div className="comps__list">
                {comps.map((c) => (
                  <CompCard
                    key={c.id}
                    comp={c}
                    subject={subject}
                    medianPpsf={medianPpsf}
                    selected={selectedId === c.id}
                    mostSimilar={bestMatchId === c.id}
                    onSelect={toggleSelected}
                  />
                ))}
              </div>
            ) : (
              <p className="comps__empty">
                No similar properties found within {distanceLabel(distance)}.{' '}
                {distance < MAX_DISTANCE && (
                  <button type="button" className="linklike" onClick={() => setDistance(DISTANCES[DISTANCES.indexOf(distance) + 1])}>
                    Try {distanceLabel(DISTANCES[DISTANCES.indexOf(distance) + 1])}
                  </button>
                )}
              </p>
            )}
          </section>
        </main>
      )}
    </div>
  );
}
