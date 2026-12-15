import { useEffect, useId, useRef, useState } from 'react';
import { searchAddresses } from '../data/provider.js';

function Highlight({ text, query }) {
  const i = text.toLowerCase().indexOf(query.trim().toLowerCase());
  if (!query.trim() || i < 0) return text;
  const end = i + query.trim().length;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, end)}</mark>
      {text.slice(end)}
    </>
  );
}

export default function SearchBar({ onSelect, size = 'large', autoFocus = false, text = '' }) {
  const [query, setQuery] = useState(text);
  // True once the person types; until then the box just shows the current address, without searching.
  const [typed, setTyped] = useState(false);
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const listId = useId();
  const boxRef = useRef(null);

  // Show the current property's address when it changes (a pick, or a reload of a property link).
  useEffect(() => {
    setQuery(text);
    setTyped(false);
  }, [text]);

  // Debounced lookup; ignores stale responses.
  useEffect(() => {
    if (!typed || query.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const t = setTimeout(async () => {
      let r = [];
      try {
        r = await searchAddresses(query);
      } catch (e) {
        console.error('Address search failed:', e);
      }
      if (!cancelled) {
        setResults(r);
        setActive(r.length ? 0 : -1);
        setLoading(false);
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, typed]);

  useEffect(() => {
    const close = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  const choose = (r) => {
    setQuery(r.line);
    setTyped(false);
    setOpen(false);
    onSelect(r.id, r.line);
  };

  const onKeyDown = (e) => {
    if (!open && e.key === 'ArrowDown') return setOpen(true);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      choose(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const showList = open && typed && query.trim().length >= 2;

  return (
    <div className={`search search--${size}`} ref={boxRef}>
      <svg className="search__icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <input
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        aria-label="Property address"
        placeholder="Start typing an address"
        autoComplete="off"
        spellCheck="false"
        autoFocus={autoFocus}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setTyped(true);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {query && (
        <button className="search__clear" type="button" aria-label="Clear search" onClick={() => { setQuery(''); setTyped(true); }}>
          ×
        </button>
      )}
      {showList && (
        <ul className="search__list" id={listId} role="listbox">
          {loading && !results.length && <li className="search__empty">Searching…</li>}
          {!loading && !results.length && (
            <li className="search__empty">No matching addresses. Check the street number or try just the street name.</li>
          )}
          {results.map((r, i) => (
            <li
              key={r.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'is-active' : ''}
              onPointerEnter={() => setActive(i)}
              onPointerDown={(e) => {
                e.preventDefault();
                choose(r);
              }}
            >
              <span className="search__line">
                <Highlight text={r.line} query={query} />
              </span>
              <span className="search__sub">{r.sub}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}