import PhotoFrame from './PhotoFrame.jsx';
import CompMap from './CompMap.jsx';
import AreaDemographics from './AreaDemographics.jsx';
import { money, number, statusLabel } from '../lib/format.js';
import { fullAddress } from '../data/provider.js';

function Fact({ label, value }) {
  return (
    <div className="fact">
      <dt>{label}</dt>
      <dd>{value ?? '—'}</dd>
    </div>
  );
}

/** The property being priced: photo, key facts and the map, in one compact row. */
export default function SubjectPanel({ subject, selected, demographics, radiusMiles }) {
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress(subject))}`;

  return (
    <section className="subject" aria-labelledby="subject-title">
      <PhotoFrame photos={subject.photos} alt={`Photo of ${subject.address.line}`} />

      <div className="subject__body">
        <div className="subject__title">
          <h1 id="subject-title">{subject.address.line}</h1>
          <span className={`badge badge--${subject.status}`}>{statusLabel[subject.status]}</span>
        </div>
        <p className="subject__city">
          <span>{subject.address.city}, {subject.address.state} {subject.address.zip}</span>
          {subject.mls && <span>MLS #{subject.mls}</span>}
          <a href={mapsUrl} target="_blank" rel="noreferrer">Open in Google Maps</a>
        </p>

        <AreaDemographics data={demographics} radiusMiles={radiusMiles} />

        <dl className="facts">
          <Fact label="Square feet" value={number(subject.sqft)} />
          <Fact label="Beds" value={subject.beds} />
          <Fact label="Baths" value={subject.baths} />
          <Fact label="Built" value={subject.yearBuilt} />
          <Fact label="Lot" value={`${number(subject.lotSqft)} sqft`} />
          {subject.price != null ? (
            <Fact label={subject.status === 'sold' ? 'Sold for' : 'List price'} value={money(subject.price)} />
          ) : (
            <Fact label={`Last sold ${subject.lastSaleDate?.slice(0, 4) ?? ''}`} value={money(subject.lastSalePrice)} />
          )}
        </dl>
      </div>

      <div className="subject__map">
        <CompMap subject={subject} selected={selected} radiusMiles={radiusMiles} />
      </div>
    </section>
  );
}
