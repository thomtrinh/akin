import PhotoFrame from './PhotoFrame.jsx';
import { date, money, number, statusLabel } from '../lib/format.js';
import { SIMILARITY_BASIS } from '../lib/similarity.js';

function Delta({ value, unit, suffix, zeroText }) {
  if (!value) return <span className="delta delta--same">{zeroText}</span>;
  const up = value > 0;
  return (
    <span className={`delta ${up ? 'delta--up' : 'delta--down'}`}>
      {up ? '+' : '−'}
      {number(Math.abs(value))}
      {unit} {suffix}
    </span>
  );
}

export default function CompCard({ comp, subject, medianPpsf, selected, mostSimilar, onSelect }) {
  const vsMedian = medianPpsf ? Math.round(((comp.ppsf - medianPpsf) / medianPpsf) * 100) : 0;

  return (
    // The whole card is the control: clicking it shows (or hides) this comp on the map.
    <article
      id={`comp-${comp.id}`}
      className={`comp ${selected ? 'is-selected' : ''} ${mostSimilar ? 'is-best' : ''}`}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${mostSimilar ? 'Most similar: ' : ''}${comp.address.line}, ${money(comp.price)}. ${selected ? 'Shown on the map' : 'Show on the map'}`}
      onClick={() => onSelect(comp.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(comp.id);
        }
      }}
    >
      {mostSimilar && (
        <span className="comp__flag" title={`Closest match to your property on ${SIMILARITY_BASIS}. Price isn’t considered.`}>
          Most similar
        </span>
      )}
      <span className={`comp__rank comp__rank--${comp.status}`} aria-label={`Map pin ${comp.rank}`}>{comp.rank}</span>
      <PhotoFrame photos={comp.photos} alt={`Photo of ${comp.address.line}`} compact />

      <div className="comp__main">
        <div className="comp__top">
          <h3>{comp.address.line}</h3>
          <strong className="comp__price">{money(comp.price)}</strong>
        </div>
        <p className="comp__meta">
          <span className={`badge badge--${comp.status}`}>{statusLabel[comp.status]}</span>
          <span>{comp.status === 'sold' ? 'Closed' : 'Listed'} {date(comp.date)}</span>
          <span>{comp.distance.toFixed(2)} mi away</span>
          {selected && <span className="comp__onmap">On the map</span>}
        </p>
        <dl className="comp__stats">
          <div><dt>Sqft</dt><dd>{number(comp.sqft)}</dd></div>
          <div><dt>$/sqft</dt><dd>{money(comp.ppsf)}</dd></div>
          <div><dt>Beds</dt><dd>{comp.beds}</dd></div>
          <div><dt>Baths</dt><dd>{comp.baths}</dd></div>
          <div><dt>Built</dt><dd>{comp.yearBuilt}</dd></div>
        </dl>
        <p className="comp__deltas">
          <Delta value={comp.sqft - subject.sqft} unit=" sqft" suffix="vs yours" zeroText="Same size as yours" />
          <Delta value={vsMedian} unit="%" suffix="$/sqft vs median" zeroText="At the median $/sqft" />
        </p>
      </div>
    </article>
  );
}