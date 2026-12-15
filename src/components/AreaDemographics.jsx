import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { money } from '../lib/format.js';

const TIP_WIDTH = 240;
const GAP = 14; // between the cursor and the explanation

/** Places the explanation beside a point, flipped as needed to stay on screen. */
function place(x, y) {
  const left = x + GAP + TIP_WIDTH > window.innerWidth - 8 ? x - GAP - TIP_WIDTH : x + GAP;
  return { left: Math.max(8, left), top: y + GAP, flipUp: y + GAP + 120 > window.innerHeight };
}

/**
 * A small "?" that shows a short explanation. With a mouse, the explanation follows the cursor;
 * from the keyboard or a tap, it sits beside the "?". It's drawn at the top of the page, so the
 * card's edges never cut it off.
 */
function Help({ children }) {
  const id = useId();
  const [at, setAt] = useState(null);
  const follow = (e) => setAt(place(e.clientX, e.clientY));
  const besideButton = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(place(r.right - GAP / 2, r.bottom - GAP / 2));
  };
  const hide = () => setAt(null);

  return (
    <span className="help">
      <button
        type="button"
        className="help__btn"
        aria-describedby={id}
        aria-label="How this is calculated"
        onMouseEnter={follow}
        onMouseMove={follow}
        onMouseLeave={hide}
        onFocus={besideButton}
        onBlur={hide}
        onKeyDown={(e) => e.key === 'Escape' && hide()}
      >
        ?
      </button>
      {createPortal(
        <span
          role="tooltip"
          id={id}
          className={`help__tip ${at ? 'is-shown' : ''} ${at?.flipUp ? 'is-up' : ''}`}
          style={at ? { left: at.left, top: at.top, width: TIP_WIDTH } : undefined}
        >
          {children}
        </span>,
        document.body,
      )}
    </span>
  );
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** The metrics as plain data, so every layout below shows the same thing. */
function metrics({ matchQuality, marketValue, avgPricePerSqft }, radiusMiles) {
  const within = `within ${plural(radiusMiles, 'mile')}`;
  return [
    {
      // PIN(area-demographics): match quality display, including the "no good matches" warning.
      key: 'match',
      label: 'Match quality',
      value: matchQuality?.label ?? null,
      help: 'How closely the nearby homes resemble this one in size, rooms, age, lot and location.',
    },
    {
      // PIN(area-demographics): market value display (+ above / − below market). Needs real sale data.
      key: 'market',
      label: 'Market value',
      value: marketValue?.label ?? null,
      help: 'Whether this home is priced above (+) or below (−) similar homes nearby, after allowing for its size.',
    },
    {
      key: 'ppsf',
      label: 'Avg. price / sq ft',
      value: avgPricePerSqft ? money(avgPricePerSqft.value) : null,
      unit: avgPricePerSqft ? '/ sq ft' : '',
      empty: 'No nearby sales',
      help: avgPricePerSqft
        ? `Each sale price divided by the home’s size, averaged across the ${plural(avgPricePerSqft.count, 'home')} that sold ${within}.`
        : `Each sale price divided by the home’s size, averaged across the homes that sold ${within}.`,
    },
  ];
}

const Value = ({ m }) =>
  m.value != null ? (
    <>
      {m.value}
      {m.unit && <span className="metric__note">{m.unit}</span>}
    </>
  ) : (
    <span className="metric__soon">{m.empty ?? 'Coming soon'}</span>
  );

/**
 * Area demographics: neighborhood metrics on the property card, shown as one row divided by thin
 * rules. Work in progress; see lib/areaDemographics.js.
 */
export default function AreaDemographics({ data, radiusMiles }) {
  return (
    <dl className="area" aria-label="Area demographics">
      {metrics(data, radiusMiles).map((m) => (
        <div key={m.key} className="metric">
          <dt>
            {m.label}
            <Help>{m.help}</Help>
          </dt>
          <dd><Value m={m} /></dd>
        </div>
      ))}
    </dl>
  );
}
