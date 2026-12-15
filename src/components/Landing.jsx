import { useEffect, useMemo, useState } from 'react';
import SearchBar from './SearchBar.jsx';
import { isLive } from '../data/provider.js';
import { sampleProperties } from '../data/sampleProperties.js';
import { moneyShort } from '../lib/format.js';
import { EditorialLanding, NoirLanding, ProductLanding } from './LandingOptions.jsx';

const byId = Object.fromEntries(sampleProperties.map((p) => [p.id, p]));

function Logo({ invert = false }) {
  return (
    <p className={`wordmark ${invert ? 'wordmark--invert' : ''}`}>
      <img src="/brand/akin-logo.png" alt="Akin" width="136" height="44" />
    </p>
  );
}

function Hint({ onOpen }) {
  return isLive ? (
    <p className="landing__hint">Type a street address. If it isn’t suggested, type the full address with city and state, then pick “Look up this exact address”.</p>
  ) : (
    <p className="landing__hint">
      Sample data for now. Try <button type="button" className="linklike" onClick={() => onOpen('p01', '4512 J St')}>4512 J St</button> or{' '}
      <span className="nowrap"><button type="button" className="linklike" onClick={() => onOpen('p18', '2018 47th St')}>2018 47th St</button>.</span>
    </p>
  );
}

/* ---------- The isometric block: 3 × 3 houses, yours in the middle ---------- */
const COS = Math.cos(Math.PI / 6), SIN = 0.5, U = 26;
const iso = (x, y, z) => [(x - y) * COS * U, (x + y) * SIN * U - z * U];
const pts = (...p) => p.map((q) => iso(...q).map((n) => n.toFixed(1)).join(',')).join(' ');

function House({ x, y, w = 2.2, d = 2.2, h = 1.6, r = 0.9, subject }) {
  const top = h, ridge = h + r, my = y + d / 2;
  return (
    <g className={`iso ${subject ? 'iso--subject' : ''}`}>
      <polygon className="iso__lot" points={pts([x - 0.35, y - 0.35, 0], [x + w + 0.35, y - 0.35, 0], [x + w + 0.35, y + d + 0.35, 0], [x - 0.35, y + d + 0.35, 0])} />
      <polygon className="iso__roof-back" points={pts([x, y, top], [x + w, y, top], [x + w, my, ridge], [x, my, ridge])} />
      <polygon className="iso__wall-r" points={pts([x + w, y, 0], [x + w, y + d, 0], [x + w, y + d, top], [x + w, my, ridge], [x + w, y, top])} />
      <polygon className="iso__wall-l" points={pts([x, y + d, 0], [x + w, y + d, 0], [x + w, y + d, top], [x, y + d, top])} />
      <polygon className="iso__win" points={pts([x + w * 0.18, y + d, top * 0.4], [x + w * 0.42, y + d, top * 0.4], [x + w * 0.42, y + d, top * 0.72], [x + w * 0.18, y + d, top * 0.72])} />
      <polygon className="iso__door" points={pts([x + w * 0.58, y + d, 0], [x + w * 0.78, y + d, 0], [x + w * 0.78, y + d, top * 0.6], [x + w * 0.58, y + d, top * 0.6])} />
      <polygon className="iso__roof" points={pts([x, y + d, top], [x + w, y + d, top], [x + w, my, ridge], [x, my, ridge])} />
    </g>
  );
}

function Tag({ x, y, z, text, delay, subject }) {
  const [sx, sy] = iso(x, y, z);
  const w = text.length * 7.4 + 18;
  return (
    <g className={`iso-tag ${subject ? 'iso-tag--subject' : ''}`} style={{ '--delay': `${delay}s` }} transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})`}>
      <rect x={-w / 2} y={-34} width={w} height={24} rx={12} />
      <path d="M-5 -10.5 L0 -4 L5 -10.5 Z" />
      <text x="0" y="-17.5" textAnchor="middle">{text}</text>
    </g>
  );
}

/** The landing page: the pitch and search, beside an isometric block of houses with your home in red. */
function BlocksLanding({ onOpen }) {
  // PIN(live-data): the neighbors' price tags are sample homes. With real data, use recent sales
  // from a showcase area, or keep them as illustration.
  const lots = useMemo(() => {
    const prices = [byId.p02, byId.p15, byId.p17, byId.p10, byId.p03, byId.p14, byId.p05, byId.p11];
    const out = [];
    let k = 0;
    for (let gy = 0; gy < 3; gy++)
      for (let gx = 0; gx < 3; gx++) {
        const subject = gx === 1 && gy === 1;
        const h = [1.5, 1.9, 1.4, 1.7, 1.6, 2.1, 1.3, 1.8, 1.5][gy * 3 + gx];
        out.push({ x: gx * 3.6, y: gy * 3.6, h, subject, p: subject ? null : prices[k++] });
      }
    return out.sort((a, b) => a.x + a.y - (b.x + b.y));
  }, []);
  const [minX, minY] = [-11.5 * COS * U, -4.2 * U];
  return (
    <main className="landing">
      <section className="landing__pitch">
        <Logo />
        <h1>Which property are you <em>pricing</em>?</h1>
        <p className="landing__lede">See what homes akin to yours sold for.</p>
        <SearchBar onSelect={onOpen} autoFocus />
        <Hint onOpen={onOpen} />
      </section>
      <section className="landing__scene" aria-hidden="true">
        <svg viewBox={`${minX} ${minY} ${23 * COS * U} ${15.5 * U}`}>
          {lots.map((l) => <House key={`${l.x}-${l.y}`} x={l.x} y={l.y} h={l.h} subject={l.subject} />)}
          {lots.map((l, i) => (
            <Tag
              key={`t${l.x}-${l.y}`}
              x={l.x + 2.2} y={l.y + 1.1} z={l.h + 0.9}
              text={l.subject ? '★ Yours' : moneyShort(l.p.price)}
              subject={l.subject}
              delay={0.25 + i * 0.12}
            />
          ))}
        </svg>
      </section>
    </main>
  );
}

/**
 * Alternative landing page, kept for later: the whole page in brand red, with rings pulsing
 * outward. Preview it at /#red; to switch, return <RedLanding> from Landing below.
 */
function RedLanding({ onOpen }) {
  return (
    <main className="landing-red">
      <div className="landing-red__rings" aria-hidden="true"><span /><span /><span /></div>
      <div className="landing-red__inner">
        <Logo invert />
        <h1>Which property are you pricing?</h1>
        <p className="landing-red__lede">See what homes akin to yours sold for.</p>
        <SearchBar onSelect={onOpen} autoFocus />
        <Hint onOpen={onOpen} />
      </div>
    </main>
  );
}


const fromHash = () => window.location.hash.slice(1);

export default function Landing({ onOpen }) {
  const [hash, setHash] = useState(fromHash);
  useEffect(() => {
    const onHash = () => setHash(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  // Options under review: /#noir, /#editorial, /#product (see LandingOptions.jsx).
  const Page = { red: RedLanding, noir: NoirLanding, editorial: EditorialLanding, product: ProductLanding }[hash] ?? BlocksLanding;
  return <Page onOpen={onOpen} />;
}
