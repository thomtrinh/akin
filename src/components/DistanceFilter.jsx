import { useEffect, useId, useRef, useState } from 'react';
import { DISTANCES, distanceLabel } from '../lib/compOptions.js';

const FILTER_ICON = (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M4 6h16M7 12h10M10 18h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
  </svg>
);

/** Button beside the search bar that opens the distance choice. */
export default function DistanceFilter({ miles, onChange }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const panelId = useId();
  const selectId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div className="filter" ref={box}>
      <button
        type="button"
        className={`filter__btn ${open ? 'is-open' : ''}`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Filters: within ${distanceLabel(miles)}`}
        onClick={() => setOpen((o) => !o)}
      >
        {FILTER_ICON}
        <span className="filter__value">{distanceLabel(miles)}</span>
      </button>
      {open && (
        <div className="filter__panel" id={panelId} role="dialog" aria-label="Filters">
          <label htmlFor={selectId}>Distance from your property</label>
          <select id={selectId} className="select" value={miles} onChange={(e) => onChange(Number(e.target.value))} autoFocus>
            {DISTANCES.map((d) => (
              <option key={d} value={d}>Within {distanceLabel(d)}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
