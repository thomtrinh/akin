import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { moneyShort } from '../lib/format.js';

function pin(label, kind) {
  return L.divIcon({
    className: '',
    html: `<div class="pin pin--${kind}"><span>${label}</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
  });
}

/** The comp's price label goes on the side away from your property, so it never covers your pin. */
const labelSide = (subject, comp) => (comp.lng < subject.lng ? 'left' : 'right');
const labelText = (comp) => `${moneyShort(comp.price)} ${comp.address.line}`;
/** Space to keep free beside the comp for its label: about 7px per character, plus padding and offset. */
const labelRoom = (comp) => Math.ceil(labelText(comp).length * 7) + 36;

/** Frames your property alone, or your property and the selected comp together. */
function Frame({ subject, selected }) {
  const map = useMap();
  useEffect(() => {
    if (selected) {
      const left = labelSide(subject, selected) === 'left';
      map.fitBounds([[subject.lat, subject.lng], [selected.lat, selected.lng]], {
        paddingTopLeft: [left ? labelRoom(selected) : 40, 44],
        paddingBottomRight: [left ? 40 : labelRoom(selected), 24],
        maxZoom: 17,
      });
    } else {
      map.setView([subject.lat, subject.lng], 16);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, subject.lat, subject.lng, selected?.id]);
  return null;
}

const ARROW_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M21 3 3 10.5l8 2.5 2.5 8z" fill="currentColor"/></svg>';

/** A button under the zoom controls that brings the map back to your property. */
function RecenterControl({ subject }) {
  const map = useMap();
  const target = useRef(subject);
  target.current = subject;

  useEffect(() => {
    const control = L.control({ position: 'topleft' });
    control.onAdd = () => {
      const bar = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
      const btn = L.DomUtil.create('a', 'map-recenter', bar);
      btn.href = '#';
      btn.role = 'button';
      btn.title = 'Back to your property';
      btn.setAttribute('aria-label', 'Back to your property');
      btn.innerHTML = ARROW_SVG;
      L.DomEvent.disableClickPropagation(bar);
      L.DomEvent.on(btn, 'click', (e) => {
        L.DomEvent.preventDefault(e);
        map.setView([target.current.lat, target.current.lng], 16);
      });
      return bar;
    };
    control.addTo(map);
    return () => control.remove();
  }, [map]);
  return null;
}

/** Your property, plus the one comp the user clicked. */
export default function CompMap({ subject, selected }) {
  return (
    <div className="mapbox">
      <MapContainer className="map" center={[subject.lat, subject.lng]} zoom={16} scrollWheelZoom={false}>
        {/* OpenStreetMap's standard tiles: free, no key. Fine for demo traffic under
            https://operations.osmfoundation.org/policies/tiles/ — switch providers before heavy use. */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <Frame subject={subject} selected={selected} />
        <RecenterControl subject={subject} />
        <Marker position={[subject.lat, subject.lng]} icon={pin('★', 'subject')} zIndexOffset={1000}>
          <Tooltip direction="top" offset={[0, -28]}>{subject.address.line} (your property)</Tooltip>
        </Marker>
        {selected && (
          <Marker key={selected.id} position={[selected.lat, selected.lng]} icon={pin(selected.rank, selected.status)}>
            <Tooltip
              permanent
              direction={labelSide(subject, selected)}
              offset={labelSide(subject, selected) === 'left' ? [-16, -16] : [16, -16]}
            >
              <strong>{moneyShort(selected.price)}</strong> {selected.address.line}
            </Tooltip>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
}
