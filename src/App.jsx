import { useCallback, useEffect, useMemo, useState } from 'react';
import SearchBar from './components/SearchBar.jsx';
import SubjectPanel from './components/SubjectPanel.jsx';
import CompCard from './components/CompCard.jsx';
import { getComparables, getProperty, isLive } from './data/provider.js';
import { median, pricePerSqft } from './lib/format.js';
import { mostSimilarId } from './lib/similarity.js';

/** Comps are the closest sold, for-sale and pending homes within this distance. */
const RADIUS_MILES = 1;

export default function App() {
  const [subjectId, setSubjectId] = useState(null);
  const [subject, setSubject] = useState(null);
  const [comps, setComps] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null); // the comp shown on the map

  useEffect(() => {
    if (!subjectId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSelectedId(null);
    Promise.all([getProperty(subjectId), getComparables(subjectId, { radiusMiles: RADIUS_MILES })])
      .then(([s, c]) => {
        if (cancelled) return;
        if (!s) throw new Error('Property not found.');
        // Comps arrive closest first; the number on each card follows that order.
        setSubject(s);
        setComps(c.map((x, i) => ({ ...x, rank: i + 1, ppsf: pricePerSqft(x) })));
        setLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        setSubject(null);
        setComps([]);
        setError(e.message || 'Something went wrong loading this property.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [subjectId]);

  const medianPpsf = useMemo(() => median(comps.map((c) => c.ppsf)), [comps]);
  const selected = comps.find((c) => c.id === selectedId) ?? null;
  const bestMatchId = useMemo(() => (subject ? mostSimilarId(subject, comps) : null), [subject, comps]);

  const toggleSelected = useCallback((id) => setSelectedId((cur) => (cur === id ? null : id)), []);

  if (!subjectId) {
    return (
      <main className="landing">
        <div className="landing__inner">
          <p className="wordmark"><img src="/brand/akin-logo.png" alt="Akin" width="136" height="44" /></p>
          <h1>Which property are you <em>pricing</em>?</h1>
          <p className="landing__lede">See what the neighbors sold for.</p>
          <SearchBar onSelect={setSubjectId} autoFocus />
          {isLive ? (
            <p className="landing__hint">Type a street address. If it isn’t suggested, type the full address with city and state, then pick “Look up this exact address”.</p>
          ) : (
            <p className="landing__hint">
              Sample data for now. Try <button type="button" className="linklike" onClick={() => setSubjectId('p01')}>4512 J St</button> or{' '}
              <button type="button" className="linklike" onClick={() => setSubjectId('p18')}>2018 47th St</button>.
            </p>
          )}
        </div>
      </main>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="wordmark wordmark--small" onClick={() => setSubjectId(null)} aria-label="Akin home: search another address">
          <img src="/brand/akin-logo.png" alt="" width="99" height="32" />
        </button>
        <SearchBar onSelect={setSubjectId} size="small" />
      </header>

      {error ? (
        <div className="loading" role="alert">
          <p>{error}</p>
          <button type="button" className="linklike" onClick={() => setSubjectId(null)}>Search another address</button>
        </div>
      ) : !subject || loading ? (
        <p className="loading" role="status">Loading property…</p>
      ) : (
        <main className="layout">
          {/* Pinned below the top bar on wide screens while the comps scroll underneath. */}
          <div className="summary">
            <SubjectPanel subject={subject} selected={selected} />
          </div>

          <section className="comps" aria-labelledby="comps-title">
            <div className="comps__head">
              <h2 id="comps-title">
                {comps.length} similar propert{comps.length === 1 ? 'y' : 'ies'} within {RADIUS_MILES} mi
              </h2>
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
              <p className="comps__empty">No similar properties found within {RADIUS_MILES} mi.</p>
            )}
          </section>
        </main>
      )}
    </div>
  );
}
