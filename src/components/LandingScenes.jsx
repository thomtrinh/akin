import { useEffect, useState } from 'react';
import { sampleProperties } from '../data/sampleProperties.js';
import { moneyShort } from '../lib/format.js';
import '../landing-scenes.css';

/*
 * Landing scene prototypes: a realtor running through a neighborhood, appraising homes, on a loop.
 * Preview at /#side, /#chase and /#iso. Every scene is drawn from the clock alone, so each loop
 * is identical and seamless.
 * PIN(live-data): the prices are sample sales.
 */

export const SOLD = sampleProperties.filter((p) => p.status === 'sold');
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ease = (p) => 1 - (1 - p) ** 3;
/** 0 → 1 → 0 bump centred on `at`, `w` wide. */
export const bump = (p, at, w) => clamp(1 - Math.abs(p - at) / w, 0, 1);
/** Pops 0 → 1 with a small overshoot, starting at `from`. */
export const pop = (p, from, len = 0.18) => {
  const q = clamp((p - from) / len, 0, 1);
  return q === 0 ? 0 : 1 + Math.sin(q * Math.PI) * 0.18 * (1 - q) + (ease(q) - 1);
};

export function useClock() {
  const [t, setT] = useState(0);
  useEffect(() => {
    let id;
    const t0 = performance.now();
    const tick = (now) => { setT(Math.max(0, now - t0) / 1000); id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  return t;
}

const SKIN = '#e0a27c', HAIR = '#3a2418', SUIT = '#d42a3c', SUIT_D = '#a51d2e', PANTS = '#2c2f45', PANTS_D = '#1f2133', SHOE = '#1d1a1c';
const HOUSE_COLORS = [
  { wall: '#f3e6d6', side: '#e2d0bb', roof: '#4a4144', trim: '#fff' },
  { wall: '#dde7ee', side: '#c6d3dc', roof: '#3c4a57', trim: '#fff' },
  { wall: '#f1dcd6', side: '#dfc2ba', roof: '#5a3d3a', trim: '#fff' },
  { wall: '#e3ead9', side: '#ccd6c0', roof: '#3f4a3a', trim: '#fff' },
];

/* ---------- Props the realtor holds ---------- */
const PROPS = {
  phone: (
    <g>
      <rect x="-3" y="-15" width="10" height="17" rx="2" fill="#1d1a1c" />
      <rect x="-1.5" y="-13" width="7" height="12" rx="1" fill="#9fd3ff" />
    </g>
  ),
  clipboard: (
    <g>
      <rect x="-2" y="-19" width="16" height="21" rx="2" fill="#b98a55" />
      <rect x="0" y="-16" width="12" height="16" fill="#fff" />
      <rect x="3" y="-21" width="6" height="4" rx="1" fill="#777" />
      <path d="M2 -12 h8 M2 -8 h8 M2 -4 h6" stroke="#bbb" strokeWidth="1.2" />
    </g>
  ),
  tape: (
    <g>
      <rect x="-3" y="-7" width="12" height="11" rx="2.5" fill="#f2c230" />
      <circle cx="3" cy="-1.5" r="2.5" fill="#8a6d10" />
    </g>
  ),
};

/** Side view, facing right, feet at (0, 0), about 115 units tall. */
function Realtor({ t, running, prop, reach = -100 }) {
  const ph = t * 2.7 * 2 * Math.PI;
  const s = running ? Math.sin(ph) : 0;
  const bob = running ? -Math.abs(Math.cos(ph)) * 5 : 0;
  const lean = running ? 8 : 0;
  const front = running ? -42 * s : prop ? reach : -20;
  const back = running ? 42 * s : 8;
  const Leg = ({ a, col }) => (
    <g transform={`rotate(${a} 0 -50)`}>
      <line x1="0" y1="-50" x2="0" y2="-27" stroke={col} strokeWidth="10" strokeLinecap="round" />
      <g transform={`rotate(${running ? 10 + Math.max(0, a) * 1.6 : 0} 0 -27)`}>
        <line x1="0" y1="-27" x2="0" y2="-6" stroke={col} strokeWidth="8.5" strokeLinecap="round" />
        <path d="M-4 -7 h11 a4 4 0 0 1 0 7 h-11 z" fill={SHOE} />
      </g>
    </g>
  );
  const Arm = ({ a, col, children }) => (
    <g transform={`rotate(${a} 0 -84)`}>
      <line x1="0" y1="-84" x2="0" y2="-60" stroke={col} strokeWidth="8" strokeLinecap="round" />
      <circle cy="-56" r="4.2" fill={SKIN} />
      {children && <g transform={`translate(0 -56) rotate(${-a})`}>{children}</g>}
    </g>
  );
  return (
    <g transform={`translate(0 ${bob}) rotate(${lean} 0 -50)`}>
      <Arm a={back} col={SUIT_D} />
      <Leg a={-34 * s} col={PANTS_D} />
      <Leg a={34 * s} col={PANTS} />
      <path d="M-11 -91 Q0 -96 11 -91 L13 -48 Q0 -44 -13 -48 Z" fill={SUIT} />
      <path d="M-1 -92 L3 -80 L7 -92 Z" fill="#fff" />
      <rect x="-3" y="-98" width="7" height="8" fill={SKIN} />
      <circle cx="2" cy="-106" r="11.5" fill={SKIN} />
      <path d="M-9.5 -101 A11.5 11.5 0 0 1 13 -110 Q6 -112 1 -107 Q-2 -103 -3 -97 Q-8 -97 -9.5 -101 Z" fill={HAIR} />
      <circle cx="-10" cy="-111" r="6.5" fill={HAIR} />
      <circle cx="8.5" cy="-106" r="1.5" fill="#1d1a1c" />
      <Arm a={front} col={SUIT}>{prop && PROPS[prop]}</Arm>
    </g>
  );
}

/** Seen from behind, feet at (0, 0). `scan` is -1 or 1 (raise the left or right arm) or 0. */
export function RealtorBack({ t, scan, suit = SUIT, suitD = SUIT_D, hair = HAIR, pants = PANTS, sole = '#cfc6bd', trim = null }) {
  const ph = t * 2.7 * 2 * Math.PI;
  const s = Math.sin(ph);
  const bob = -Math.abs(Math.cos(ph)) * 6;
  const lift = (v) => Math.max(0, v) * 14;
  const Leg = ({ x, l }) => (
    <g>
      <rect x={x - 5.5} y={-56} width="11" height={50 - l} rx="5" fill={pants} />
      <ellipse cx={x} cy={-5 - l} rx="6.5" ry={l > 4 ? 4.5 : 3.5} fill={l > 4 ? sole : SHOE} />
    </g>
  );
  const Arm = ({ side }) => {
    const raised = scan === side;
    const a = raised ? -side * 150 : side * (6 + 16 * s * side);
    return (
      <g transform={`rotate(${a} ${side * 17} -88)`}>
        <line x1={side * 17} y1="-88" x2={side * 18} y2="-62" stroke={suitD} strokeWidth="8.5" strokeLinecap="round" />
        <circle cx={side * 18} cy="-58" r="4.5" fill={SKIN} />
        {raised && (
          <g transform={`translate(${side * 18} -58) rotate(${-a})`}>
            <rect x="-6" y="-12" width="12" height="18" rx="2.5" fill="#1d1a1c" />
            <circle r="16" fill="url(#phone-glow)" />
          </g>
        )}
      </g>
    );
  };
  return (
    <g transform={`translate(0 ${bob})`}>
      <Leg x={-7} l={lift(s)} />
      <Leg x={7} l={lift(-s)} />
      <Arm side={-1} />
      <Arm side={1} />
      <path d="M-17 -93 Q0 -98 17 -93 L14 -50 Q0 -46 -14 -50 Z" fill={suit} />
      <path d="M0 -62 V-50" stroke={suitD} strokeWidth="1.5" />
      {trim && <path d="M-16 -90 L-13.5 -51 M16 -90 L13.5 -51 M-13 -52 Q0 -48 13 -52" fill="none" stroke={trim} strokeWidth="1.6" strokeLinecap="round" />}
      <rect x="-4" y="-100" width="8" height="8" fill={SKIN} />
      <circle cx="-12.5" cy="-104" r="3.5" fill={SKIN} />
      <circle cx="12.5" cy="-104" r="3.5" fill={SKIN} />
      <circle cy="-106" r="12.5" fill={hair} />
      <circle cy="-119" r="7" fill={hair} />
      {trim && <path d="M-8 -113 A10 10 0 0 1 7 -114" fill="none" stroke={trim} strokeWidth="1.4" opacity="0.6" strokeLinecap="round" />}
      <rect x="-4" y="-114" width="8" height="3" rx="1.5" fill={suitD} />
    </g>
  );
}

function SoldTag({ price, scale = 1, opacity = 1 }) {
  if (scale <= 0.01) return null;
  const text = `Sold ${moneyShort(price)}`;
  const w = text.length * 7.6 + 22;
  return (
    <g className="scene-tag" transform={`scale(${scale.toFixed(3)})`} opacity={opacity}>
      <rect x={-w / 2} y="-34" width={w} height="26" rx="13" />
      <path d="M-6 -8.5 L0 -1 L6 -8.5 Z" />
      <text y="-16.5" textAnchor="middle">{text}</text>
    </g>
  );
}

/* =====================================================================================
 * A. Side view: the camera tracks her past the houses; she stops at each for a task.
 * ===================================================================================== */
const S = 440; // distance between houses
const RUN = 1.7, STOP = 2.1, PER = RUN + STOP, LOOP = PER * 4;
const STOP_X = 470; // where the house's centre sits on screen while she works on it
const TASKS = ['photo', 'measure', 'notes', 'sign'];
const TASK_PROP = { photo: 'phone', measure: 'tape', notes: 'clipboard', sign: null };

function SideHouse({ i, cx, state, p, task }) {
  const c = HOUSE_COLORS[((i % 4) + 4) % 4];
  const price = SOLD[((i % 4) + 4) % 4].price;
  const by = 352;
  const done = state === 'done';
  const active = state === 'active';
  const tagScale = done ? 1 : active ? pop(p, 0.62) : 0;
  const showSign = task === 'sign' && (done || (active && p > 0.15));
  return (
    <g transform={`translate(${cx.toFixed(1)} 0)`}>
      <rect x="-150" y={by} width="300" height="10" fill="#cfdcc3" />
      <rect x="-115" y={by - 128} width="230" height="128" fill={c.wall} />
      <polygon points={`-134,${by - 124} 0,${by - 206} 134,${by - 124}`} fill={c.roof} />
      <rect x="50" y={by - 196} width="22" height="40" fill={c.roof} />
      <rect x="-88" y={by - 98} width="46" height="40" fill="#cfe2ee" stroke={c.trim} strokeWidth="5" />
      <rect x="40" y={by - 98} width="46" height="40" fill="#cfe2ee" stroke={c.trim} strokeWidth="5" />
      <rect x="-20" y={by - 74} width="38" height="74" fill={c.roof} opacity="0.85" />
      <circle cx="10" cy={by - 36} r="2.5" fill="#f2c230" />
      <ellipse cx="-120" cy={by - 8} rx="34" ry="20" fill="#9cbf8a" />
      <ellipse cx="128" cy={by - 6} rx="26" ry="16" fill="#8fb57c" />
      {showSign && (
        <g transform={`translate(-60 ${by + 6}) scale(${done ? 1 : pop(p, 0.15).toFixed(3)})`}>
          <rect x="-2" y="-58" width="5" height="58" fill="#6b5a4c" />
          <rect x="-28" y="-62" width="58" height="30" rx="3" fill={SUIT} />
          <text x="1" y="-41" textAnchor="middle" className="scene-sign">SOLD</text>
        </g>
      )}
      {active && task === 'photo' && (
        <g>
          {[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => (
            <path
              key={`${sx}${sy}`}
              d={`M${sx * 150} ${by - 110 + sy * 112 + -sy * 26} V${by - 110 + sy * 112} H${sx * 150 - sx * 26}`}
              fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round"
              opacity={bump(p, 0.35, 0.3)}
            />
          ))}
          <rect x="-160" y={by - 230} width="320" height="250" fill="#fff" opacity={bump(p, 0.45, 0.12) * 0.9} />
        </g>
      )}
      {active && task === 'measure' && (() => {
        const w = 230 * ease(clamp((p - 0.08) / 0.4, 0, 1));
        return (
          <g className="scene-measure">
            <line x1="-115" y1={by + 18} x2={-115 + w} y2={by + 18} />
            <line x1="-115" y1={by + 10} x2="-115" y2={by + 26} />
            {w > 228 && <line x1="115" y1={by + 10} x2="115" y2={by + 26} />}
            <text y={by + 44} textAnchor="middle" opacity={clamp((p - 0.45) / 0.1, 0, 1)}>
              {SOLD[1].sqft.toLocaleString()} sqft
            </text>
          </g>
        );
      })()}
      <g transform={`translate(0 ${by - 214})`}><SoldTag price={price} scale={tagScale} /></g>
    </g>
  );
}

export function SideScene() {
  const t = useClock();
  const tl = t % LOOP;
  const k = Math.floor(tl / PER);
  const r = tl - k * PER;
  const running = r < RUN;
  const p = running ? 0 : (r - RUN) / STOP;
  const off = k * S + Math.min(r, RUN) * (S / RUN);
  const task = TASKS[k];
  const stateOf = (i) => (i < k ? 'done' : i === k ? (running ? 'next' : 'active') : 'next');
  const hills = (-(off * 0.2) % 800);
  const trees = (-(off * 0.55) % 800);
  return (
    <div className="scene">
      <svg viewBox="0 0 800 460" role="img" aria-label="A realtor running down a street, appraising each house">
        <defs>
          <linearGradient id="sky-a" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffe9de" />
            <stop offset="1" stopColor="#fff8f1" />
          </linearGradient>
        </defs>
        <rect width="800" height="460" fill="url(#sky-a)" />
        <circle cx="650" cy="90" r="46" fill="#ffd2bd" />
        {[0, 800].map((dx) => (
          <path key={dx} transform={`translate(${hills + dx} 0)`} fill="#f2d6cb" d="M0 260 Q100 190 220 240 T460 230 T680 220 T800 260 V360 H0 Z" />
        ))}
        {[0, 800].map((dx) => (
          <g key={dx} transform={`translate(${trees + dx} 0)`} fill="#d9c8b4">
            {[40, 230, 400, 610].map((x) => (
              <g key={x}><rect x={x - 3} y="250" width="6" height="60" /><circle cx={x} cy="240" r="30" /></g>
            ))}
          </g>
        ))}
        {[-2, -1, 0, 1, 2, 3, 4, 5].map((i) => {
          const cx = STOP_X + S + i * S - off;
          if (cx < -260 || cx > 1060) return null;
          const ii = ((i % 4) + 4) % 4;
          return <SideHouse key={i} i={i} cx={cx} state={i < 0 ? 'done' : i > 3 ? 'next' : stateOf(i)} p={p} task={TASKS[ii]} />;
        })}
        <rect y="362" width="800" height="26" fill="#ebe3db" />
        <g transform={`translate(${-(off % 60)} 0)`} stroke="#d8cec4" strokeWidth="2">
          {Array.from({ length: 16 }, (_, j) => <line key={j} x1={j * 60} y1="362" x2={j * 60 - 8} y2="388" />)}
        </g>
        <rect y="388" width="800" height="8" fill="#cfc5bb" />
        <rect y="396" width="800" height="64" fill="#58524f" />
        <g transform={`translate(${-((off * 1.15) % 140)} 0)`} fill="#e9e1d8">
          {Array.from({ length: 8 }, (_, j) => <rect key={j} x={j * 140} y="426" width="70" height="5" rx="2.5" />)}
        </g>
        <ellipse cx="300" cy="380" rx={running ? 26 : 22} ry="5" fill="#000" opacity="0.12" />
        <g transform="translate(300 380) scale(1.3)">
          <Realtor t={t} running={running} prop={running ? null : TASK_PROP[task]} reach={task === 'sign' ? -70 : -105} />
        </g>
        {!running && task === 'notes' && (
          <g transform="translate(212 150)" className="scene-bubble" opacity={clamp(p * 6, 0, 1) * clamp((1 - p) * 8, 0, 1)}>
            <rect width="150" height="86" rx="12" />
            <path d="M70 86 l14 14 l4 -14 z" />
            {[`✓ ${SOLD[2].beds} bd · ${SOLD[2].baths} ba`, `✓ Built ${SOLD[2].yearBuilt}`, `✓ ${SOLD[2].sqft.toLocaleString()} sqft`].map((line, j) => (
              <text key={j} x="14" y={26 + j * 22} opacity={clamp((p - 0.1 - j * 0.15) * 8, 0, 1)}>{line}</text>
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}

/* =====================================================================================
 * B. Chase cam: behind her as she runs down the middle of the street, scanning each house.
 * ===================================================================================== */
export const F = 340, HZ = 178, CX = 400, CAMH = 2.4;
export const proj = (x, y, z) => [CX + (x * F) / z, HZ + ((CAMH - y) * F) / z];
export const poly = (...pts) => pts.map((q) => proj(...q).map((n) => n.toFixed(1)).join(',')).join(' ');
export const SPAN = 40, SPEED = 5.2;
export const CHASE_HOUSES = Array.from({ length: 8 }, (_, i) => ({ i, zw: 4 + i * 5, side: i % 2 ? 1 : -1 }));

function ChaseHouse({ h, Z, scanP }) {
  const c = HOUSE_COLORS[h.i % 4];
  const s = h.side, X = s * 6.4, W = 7.5, D = 5.5, H = 3.3, R = 2.3;
  const fog = clamp((SPAN - Z) / 12, 0, 1);
  const tagScale = clamp(11 / Z, 0.4, 1) * pop(clamp((22 - Z) / 8, 0, 1), 0.55, 0.2) * clamp((Z - 9) / 3, 0, 1);
  const [tx, ty] = proj(X + (s * W) / 2, H + R + 0.6, Z);
  const tz = Z - 1.4;
  const [trx, try_] = proj(s * 4.9, 2.6, tz);
  const [tbx, tby] = proj(s * 4.9, 0, tz);
  return (
    <g opacity={fog}>
      {tz > 1.6 && (
        <g>
          <line x1={tbx} y1={tby} x2={trx} y2={try_} stroke="#8a6f5a" strokeWidth={(0.25 * F) / tz} />
          <circle cx={trx} cy={try_} r={(1.2 * F) / tz} fill="#9cbf8a" />
        </g>
      )}
      <polygon points={poly([X, 0, Z], [X, 0, Z + D], [X, H, Z + D], [X, H, Z])} fill={c.side} />
      <polygon points={poly([X, 1.1, Z + 0.8], [X, 1.1, Z + 2], [X, 2.3, Z + 2], [X, 2.3, Z + 0.8])} fill="#cfe2ee" />
      <polygon points={poly([X, 0, Z + 3.1], [X, 0, Z + 4.1], [X, 2.1, Z + 4.1], [X, 2.1, Z + 3.1])} fill={c.roof} opacity="0.85" />
      <polygon points={poly([X, H, Z], [X, H, Z + D], [X + (s * W) / 2, H + R, Z + D], [X + (s * W) / 2, H + R, Z])} fill={c.roof} />
      <polygon points={poly([X, 0, Z], [X + s * W, 0, Z], [X + s * W, H, Z], [X + (s * W) / 2, H + R, Z], [X, H, Z])} fill={c.wall} />
      <polygon points={poly([X + s * W * 0.2, 1.1, Z], [X + s * W * 0.42, 1.1, Z], [X + s * W * 0.42, 2.3, Z], [X + s * W * 0.2, 2.3, Z])} fill="#cfe2ee" />
      <polygon points={poly([X + s * W * 0.58, 1.1, Z], [X + s * W * 0.8, 1.1, Z], [X + s * W * 0.8, 2.3, Z], [X + s * W * 0.58, 2.3, Z])} fill="#cfe2ee" />
      {scanP > 0 && scanP < 1 && (
        <polygon
          points={poly([X, 0, Z], [X + s * W, 0, Z], [X + s * W, H, Z], [X + (s * W) / 2, H + R, Z], [X, H, Z])}
          fill="#fff" opacity={bump(scanP, 0.55, 0.12) * 0.85}
        />
      )}
      <g transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)})`}><SoldTag price={SOLD[h.i % 4].price} scale={tagScale} /></g>
    </g>
  );
}

export function ChaseScene() {
  const t = useClock();
  const cz = (t * SPEED) % SPAN;
  const houses = CHASE_HOUSES.map((h) => ({ h, Z: ((((h.zw - cz - 2) % SPAN) + SPAN) % SPAN) + 2 })).sort((a, b) => b.Z - a.Z);
  const scanning = houses.find(({ Z }) => Z > 14 && Z < 22);
  const scanP = scanning ? (22 - scanning.Z) / 8 : 0;
  const dash = cz % 4;
  const beamTo = scanning && proj(scanning.h.side * (6.4 + 3.75), 2.6, scanning.Z);
  const phoneAt = scanning && [400 + scanning.h.side * 50, 300];
  return (
    <div className="scene">
      <svg viewBox="0 0 800 460" role="img" aria-label="Seen from behind, a realtor runs down a street and scans each house with her phone">
        <defs>
          <linearGradient id="sky-b" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffe3d6" />
            <stop offset="1" stopColor="#fff6ee" />
          </linearGradient>
          <radialGradient id="phone-glow"><stop offset="0" stopColor="#bfe3ff" stopOpacity="0.9" /><stop offset="1" stopColor="#bfe3ff" stopOpacity="0" /></radialGradient>
          <linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0.9" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        </defs>
        <rect width="800" height="460" fill="url(#sky-b)" />
        <circle cx="400" cy="150" r="60" fill="#ffd2bd" />
        <path d="M0 178 Q120 140 260 168 T520 160 T800 172 V180 H0 Z" fill="#f0d2c6" />
        <rect y="178" width="800" height="282" fill="#dfe8d4" />
        <polygon points={poly([-5.6, 0, 1.2], [5.6, 0, 1.2], [5.6, 0, 200], [-5.6, 0, 200])} fill="#ece4dc" />
        <polygon points={poly([-3.6, 0, 1.2], [3.6, 0, 1.2], [3.6, 0, 200], [-3.6, 0, 200])} fill="#5d5754" />
        {Array.from({ length: 12 }, (_, m) => {
          const z = m * 4 + 1.5 - dash;
          if (z < 1.3) return null;
          return <polygon key={m} points={poly([-0.12, 0, z], [0.12, 0, z], [0.12, 0, z + 1.8], [-0.12, 0, z + 1.8])} fill="#efe7df" />;
        })}
        {houses.map(({ h, Z }) => (
          <ChaseHouse key={h.i} h={h} Z={Z} scanP={scanning && scanning.h === h ? scanP : 0} />
        ))}
        {scanning && scanP > 0.15 && scanP < 0.75 && (
          <polygon
            points={`${phoneAt[0]},${phoneAt[1]} ${beamTo[0]},${beamTo[1] - 30} ${beamTo[0]},${beamTo[1] + 60}`}
            fill="url(#beam)" opacity={bump(scanP, 0.45, 0.3)}
          />
        )}
        <ellipse cx="400" cy="452" rx="34" ry="7" fill="#000" opacity="0.18" />
        <g transform="translate(400 450) scale(1.45)">
          <RealtorBack t={t} scan={scanning && scanP > 0.1 && scanP < 0.8 ? scanning.h.side : 0} />
        </g>
      </svg>
    </div>
  );
}

/* =====================================================================================
 * C. Bird's-eye: an isometric neighborhood, the camera following her around one block.
 * ===================================================================================== */
const COS = Math.cos(Math.PI / 6), U = 24;
const iso = (x, y, z = 0) => [(x - y) * COS * U, (x + y) * 0.5 * U - z * U];
const ipts = (...p) => p.map((q) => iso(...q).map((n) => n.toFixed(1)).join(',')).join(' ');
const rnd = (n) => ((Math.sin(n * 12.9898) * 43758.5453) % 1 + 1) % 1;
const LOTS = [];
for (let bx = -1; bx <= 1; bx++)
  for (let by = -1; by <= 1; by++)
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 2; k++) {
        const n = LOTS.length;
        LOTS.push({ n, x: bx * 9 + j * 3.4, y: by * 9 + k * 3.4, h: 1.3 + rnd(n) * 0.8, c: HOUSE_COLORS[n % 4] });
      }
const CORNERS = [[-1.7, -1.7], [7.3, -1.7], [7.3, 7.3], [-1.7, 7.3]];
const EDGE = 9, ISPEED = 5, AT = 2.8, ISTOP = 2.1;
const IRUN = EDGE / ISPEED, IPER = IRUN + ISTOP, ILOOP = IPER * 4;
const STOPS = CORNERS.map(([x, y], e) => {
  const [nx, ny] = CORNERS[(e + 1) % 4];
  const dx = Math.sign(nx - x), dy = Math.sign(ny - y);
  const sx = x + dx * AT, sy = y + dy * AT;
  const lot = LOTS.reduce((a, b) => (Math.hypot(b.x + 1.1 - sx, b.y + 1.1 - sy) < Math.hypot(a.x + 1.1 - sx, a.y + 1.1 - sy) ? b : a));
  return { dx, dy, lot };
});

function IsoHouse({ x, y, h, c, flash = 0 }) {
  const w = 2.2, r = 0.8, my = y + w / 2;
  return (
    <g>
      <polygon points={ipts([x, y, h], [x + w, y, h], [x + w, my, h + r], [x, my, h + r])} fill={c.roof} />
      <polygon points={ipts([x + w, y, 0], [x + w, y + w, 0], [x + w, y + w, h], [x + w, my, h + r], [x + w, y, h])} fill={c.side} />
      <polygon points={ipts([x, y + w, 0], [x + w, y + w, 0], [x + w, y + w, h], [x, y + w, h])} fill={c.wall} />
      <polygon points={ipts([x + 0.4, y + w, h * 0.4], [x + 0.9, y + w, h * 0.4], [x + 0.9, y + w, h * 0.72], [x + 0.4, y + w, h * 0.72])} fill="#cfe2ee" />
      <polygon points={ipts([x + 1.3, y + w, 0], [x + 1.75, y + w, 0], [x + 1.75, y + w, h * 0.6], [x + 1.3, y + w, h * 0.6])} fill={c.roof} opacity="0.85" />
      <polygon points={ipts([x, y + w, h], [x + w, y + w, h], [x + w, my, h + r], [x, my, h + r])} fill={c.roof} opacity="0.9" />
      {flash > 0 && <polygon points={ipts([x, y + w, 0], [x + w, y + w, 0], [x + w, y, 0], [x + w, y, h], [x + w, my, h + r], [x, my, h + r], [x, y + w, h])} fill="#fff" opacity={flash} />}
    </g>
  );
}

export function IsoScene() {
  const t = useClock();
  const tl = t % ILOOP;
  const e = Math.floor(tl / IPER);
  const r = tl - e * IPER;
  const tA = AT / ISPEED;
  const stopped = r >= tA && r < tA + ISTOP;
  const p = stopped ? (r - tA) / ISTOP : 0;
  const d = r < tA ? r * ISPEED : stopped ? AT : AT + (r - tA - ISTOP) * ISPEED;
  const { dx, dy, lot } = STOPS[e];
  const px = CORNERS[e][0] + dx * d, py = CORNERS[e][1] + dy * d;
  const [cx, cy] = iso(px, py);
  const lotScreen = iso(lot.x + 1.1, lot.y + 1.1);
  const faceLeft = stopped ? lotScreen[0] < cx : dx - dy < 0;
  const W = 720, H = 414;
  const visited = (i) => i < e || (i === e && (stopped ? p > 0.55 : r >= tA + ISTOP));
  const key = px + py;
  const houses = [...LOTS].sort((a, b) => a.x + a.y - (b.x + b.y));
  const behind = houses.filter((l) => l.x + l.y + 2.2 <= key);
  const front = houses.filter((l) => l.x + l.y + 2.2 > key);
  const drawLot = (l) => <IsoHouse key={l.n} {...l} flash={stopped && l === lot ? bump(p, 0.4, 0.12) * 0.85 : 0} />;
  return (
    <div className="scene">
      <svg viewBox={`${(cx - W / 2).toFixed(1)} ${(cy - H / 2 - 30).toFixed(1)} ${W} ${H}`} role="img" aria-label="From above, a realtor runs around a block and stops at houses to appraise them">
        <polygon points={ipts([-14, -14], [20, -14], [20, 20], [-14, 20])} fill="#d6cfc8" />
        {[-1, 0, 1].flatMap((bx) => [-1, 0, 1].map((by) => (
          <polygon key={`${bx}${by}`} points={ipts([bx * 9 - 0.6, by * 9 - 0.6], [bx * 9 + 6.2, by * 9 - 0.6], [bx * 9 + 6.2, by * 9 + 6.2], [bx * 9 - 0.6, by * 9 + 6.2])} fill="#dfe8d4" />
        )))}
        {CORNERS.map(([x, y], i) => {
          const [nx, ny] = CORNERS[(i + 1) % 4];
          return <polyline key={i} points={ipts([x, y], [nx, ny])} fill="none" stroke="#efe7df" strokeWidth="2" strokeDasharray="8 10" />;
        })}
        {behind.map(drawLot)}
        <g transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)})`}>
          <ellipse rx="14" ry="5" fill="#000" opacity="0.15" />
          <g transform={`scale(${faceLeft ? -0.55 : 0.55} 0.55)`}>
            <Realtor t={t} running={!stopped} prop={stopped ? (e % 2 ? 'clipboard' : 'phone') : null} />
          </g>
        </g>
        {front.map(drawLot)}
        {STOPS.map((s, i) => {
          const [tx, ty] = iso(s.lot.x + 1.1, s.lot.y + 1.1, s.lot.h + 1.3);
          const scale = i === e && stopped ? pop(p, 0.55) : visited(i) ? 1 : 0;
          return <g key={i} transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)}) scale(0.8)`}><SoldTag price={SOLD[i].price} scale={scale} /></g>;
        })}
        {stopped && e % 2 === 1 && (
          <g transform={`translate(${(cx + (faceLeft ? -130 : 20)).toFixed(1)} ${(cy - 120).toFixed(1)})`} className="scene-bubble" opacity={clamp(p * 6, 0, 1) * clamp((1 - p) * 8, 0, 1)}>
            <rect width="112" height="62" rx="10" />
            {[`✓ ${SOLD[e].beds} bd · ${SOLD[e].baths} ba`, `✓ ${SOLD[e].sqft.toLocaleString()} sqft`].map((line, j) => (
              <text key={j} x="11" y={25 + j * 21} opacity={clamp((p - 0.1 - j * 0.15) * 8, 0, 1)}>{line}</text>
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}
