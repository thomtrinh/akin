import { useEffect, useMemo, useState } from 'react';
import SearchBar from './SearchBar.jsx';
import { ChaseScene, IsoScene, SideScene } from './LandingScenes.jsx';
import SuburbChase from './LandingSuburb.jsx';
import { BrandChase, CyberChase, HoloChase, NeonChase } from './LandingFuture.jsx';
import { isLive } from '../data/provider.js';
import { sampleProperties } from '../data/sampleProperties.js';
import { moneyShort } from '../lib/format.js';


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

/* ---------- The radar: a street map around your home, with a sweep that finds the sales ---------- */
const SWEEP_S = 7; // seconds per turn of the sweep; every comp lights up once per turn
const TILT = (-14 * Math.PI) / 180; // the street grid is turned a little, like a real map
const rot = ([x, y]) => [x * Math.cos(TILT) - y * Math.sin(TILT), x * Math.sin(TILT) + y * Math.cos(TILT)];

/** Builds the map once: blocks of buildings on a tilted grid, yours in the middle, comps spread around. */
function buildMap() {
  const BW = 124, BH = 88, ROAD = 16, rnd = (i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
  const blocks = [], homes = [];
  let i = 0;
  for (let by = -5; by <= 4; by++)
    for (let bx = -4; bx <= 3; bx++) {
      const x0 = bx * BW + ROAD / 2, y0 = by * BH + ROAD / 2, w = BW - ROAD, h = BH - ROAD;
      const park = (bx === -3 && by === 1) || (bx === 2 && by === -3);
      blocks.push({ x: x0, y: y0, w, h, park });
      if (park) continue;
      for (let row = 0; row < 2; row++)
        for (let col = 0; col < 4; col++) {
          const lw = w / 4, lh = h / 2, k = i++;
          const bwid = lw - 7 - rnd(k) * 5, bhgt = lh - 9 - rnd(k + 99) * 6;
          homes.push({ x: x0 + col * lw + (lw - bwid) / 2, y: y0 + row * lh + (row ? lh - bhgt - 3 : 3), w: bwid, h: bhgt });
        }
    }
  // Shift so the home nearest the middle sits exactly at (0, 0): that one is yours.
  const centre = (b) => [b.x + b.w / 2, b.y + b.h / 2];
  const you = homes.reduce((a, b) => (Math.hypot(...centre(b)) < Math.hypot(...centre(a)) ? b : a));
  const [dx, dy] = centre(you);
  for (const b of [...blocks, ...homes]) { b.x -= dx; b.y -= dy; }
  // On screen, after the tilt: how far each home is, and where the sweep (clockwise from 12 o'clock) meets it.
  for (const b of homes) {
    const [sx, sy] = rot(centre(b));
    Object.assign(b, { sx, sy, dist: Math.hypot(sx, sy), angle: ((Math.atan2(sx, -sy) * 180) / Math.PI + 360) % 360 });
  }
  // One comp in each tenth of the circle, alternating near and far.
  // PIN(live-data): the prices are sample sales. With real data, use recent sales from a showcase area.
  const prices = sampleProperties.filter((p) => p.status === 'sold').map((p) => p.price);
  const comps = [];
  for (let bin = 0; bin < 10; bin++) {
    const want = bin % 2 ? 205 : 120;
    const pick = homes
      .filter((b) => b.angle >= bin * 36 + 6 && b.angle < bin * 36 + 30 && b.dist > 70 && b.dist < 250)
      .sort((a, b) => Math.abs(a.dist - want) - Math.abs(b.dist - want))[0];
    if (pick) comps.push(Object.assign(pick, { comp: true, price: prices[bin % prices.length], delay: (pick.angle / 360) * SWEEP_S }));
  }
  return { blocks, homes, you, comps };
}

function Radar() {
  const { blocks, homes, you, comps } = useMemo(buildMap, []);
  const deg = (TILT * 180) / Math.PI;
  return (
    <div className="radar" style={{ '--sweep': `${SWEEP_S}s` }}>
      <svg viewBox="-300 -300 600 600">
        <defs>
          <radialGradient id="radar-fade">
            <stop offset="0.55" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </radialGradient>
          <mask id="radar-mask"><circle r="300" fill="url(#radar-fade)" /></mask>
        </defs>
        <g mask="url(#radar-mask)">
          <rect className="radar__ground" x="-300" y="-300" width="600" height="600" />
          <g transform={`rotate(${deg})`}>
            {blocks.map((b, i) => <rect key={i} className={b.park ? 'radar__park' : 'radar__block'} x={b.x} y={b.y} width={b.w} height={b.h} rx="5" />)}
            {homes.map((b, i) => (
              <rect
                key={i}
                className={b === you ? 'radar__you' : b.comp ? 'radar__comp' : 'radar__home'}
                style={b.comp ? { animationDelay: `${b.delay}s` } : undefined}
                x={b.x} y={b.y} width={b.w} height={b.h} rx="2.5"
              />
            ))}
          </g>
        </g>
        {[90, 180, 270].map((r, i) => (
          <g key={r} className="radar__ring">
            <circle r={r} />
            <text x={r * 0.71 + 6} y={-r * 0.71 - 6}>{['0.5 mi', '1 mi', '1.5 mi'][i]}</text>
          </g>
        ))}
        <circle className="radar__ping" r="270" />
        <circle className="radar__ping radar__ping--late" r="270" />
        {comps.map((c, i) => (
          <g key={i} transform={`translate(${c.sx.toFixed(1)} ${c.sy.toFixed(1)})`}>
            <circle className="radar__burst" r="22" style={{ animationDelay: `${c.delay}s` }} />
            <g className="radar__tag" style={{ animationDelay: `${c.delay}s` }}>
              <rect x="-33" y="-40" width="66" height="26" rx="13" />
              <path d="M-5 -14.5 L0 -8 L5 -14.5 Z" />
              <text y="-22" textAnchor="middle">{moneyShort(c.price)}</text>
            </g>
          </g>
        ))}
        <g className="radar__yours">
          <circle className="radar__halo" r="16" />
          <rect x="-36" y="-48" width="72" height="28" rx="14" />
          <path d="M-5 -20.5 L0 -14 L5 -20.5 Z" />
          <text y="-29" textAnchor="middle">★ Yours</text>
        </g>
      </svg>
      <div className="radar__sweep" />
    </div>
  );
}

/** The landing page: the pitch and search, beside a radar that finds sales around your home. */
// The landing scene: a realtor running down the street in Akin's colours, scanning houses for their
// sold prices. Runner designs under review: /#runner-a (default), /#runner-b, /#runner-c.
// Earlier prototypes stay reachable for comparison: /#radar, /#side, /#chase, /#iso, /#neon, /#holo, /#cyber.
const SCENES = {
  radar: Radar, side: SideScene, chase: ChaseScene, iso: IsoScene, neon: NeonChase, holo: HoloChase, cyber: CyberChase,
  'runner-b': () => <BrandChase runner="b" />, 'runner-c': () => <BrandChase runner="c" />,
  'wood': BrandChase,
  'runner-ed': () => <BrandChase runner="ed" />, 'runner-sil': () => <BrandChase runner="sil" />,
  'runner-poly': () => <BrandChase runner="poly" />, 'runner-none': () => <BrandChase runner="none" />,
};

// Ways to blend the scene into the page, under review: /#blend-fade, /#blend-band, /#blend-sky.
const BLENDS = { 'blend-fade': 'landing--fade', 'blend-band': 'landing--band', 'blend-sky': 'landing--sky' };

// Phones get the headline and search alone: no picture, and no animation running out of sight.
const PHONE = '(max-width: 700px)';
function useIsPhone() {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(PHONE).matches);
  useEffect(() => {
    const mq = window.matchMedia(PHONE);
    const on = () => setPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return phone;
}

function BlocksLanding({ onOpen, hash }) {
  const Scene = SCENES[hash] ?? SuburbChase;
  const phone = useIsPhone();
  return (
    <main className={`landing ${BLENDS[hash] ?? ''}`}>
      <section className="landing__pitch">
        <Logo />
        <h1>See how homes<br /><em>akin</em> to yours<br />are priced.</h1>
        <p className="landing__lede">Competitive pricing for agents, brokers, and realtors.</p>
        <SearchBar onSelect={onOpen} autoFocus />
        <Hint onOpen={onOpen} />
      </section>
      {!phone && (
        <section className="landing__scene" aria-hidden="true">
          <Scene />
        </section>
      )}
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
  return hash === 'red' ? <RedLanding onOpen={onOpen} /> : <BlocksLanding onOpen={onOpen} hash={hash} />;
}
