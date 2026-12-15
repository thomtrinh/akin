import { useMemo } from 'react';
import { MapContainer, Marker, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import SearchBar from './SearchBar.jsx';
import { isLive } from '../data/provider.js';
import { sampleProperties } from '../data/sampleProperties.js';
import { moneyShort } from '../lib/format.js';

/** Where the background map is centered: East Sacramento, where the sample homes are. */
const SHOWCASE_CENTER = [38.5708, -121.4495];

const priceTag = (p) =>
  L.divIcon({ className: '', html: `<span class="ptag ptag--${p.status}">${moneyShort(p.price)}</span>`, iconSize: null, iconAnchor: [0, 0] });

/** A still, muted map of a neighborhood with recent prices on it, behind the search. */
function BackgroundMap() {
  // PIN(live-data): these price tags are the sample homes. With real data, show recent sales
  // from a fixed showcase area (or the visitor's area) instead.
  const homes = useMemo(() => sampleProperties.filter((p) => p.price), []);
  return (
    <div className="landing__bg" aria-hidden="true">
      <MapContainer
        className="landing__map"
        center={SHOWCASE_CENTER}
        zoom={16}
        zoomControl={false}
        attributionControl={false}
        dragging={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        touchZoom={false}
        keyboard={false}
        boxZoom={false}
      >
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {homes.map((p) => (
          <Marker key={p.id} position={[p.lat, p.lng]} icon={priceTag(p)} interactive={false} keyboard={false} />
        ))}
      </MapContainer>
    </div>
  );
}

/** The landing page: a neighborhood map behind a floating search card. */
export default function Landing({ onOpen }) {
  return (
    <main className="landing">
      <BackgroundMap />
      <div className="landing__card">
        <p className="wordmark"><img src="/brand/akin-logo.png" alt="Akin" width="136" height="44" /></p>
        <h1>Which property are you <em>pricing</em>?</h1>
        <p className="landing__lede">See what the neighbors sold for.</p>
        <SearchBar onSelect={onOpen} autoFocus />
        {isLive ? (
          <p className="landing__hint">Type a street address. If it isn’t suggested, type the full address with city and state, then pick “Look up this exact address”.</p>
        ) : (
          <p className="landing__hint">
            Sample data for now. Try <button type="button" className="linklike" onClick={() => onOpen('p01', '4512 J St')}>4512 J St</button> or{' '}
            <button type="button" className="linklike" onClick={() => onOpen('p18', '2018 47th St')}>2018 47th St</button>.
          </p>
        )}
      </div>
      <p className="landing__credit">Map © OpenStreetMap contributors</p>
    </main>
  );
}
