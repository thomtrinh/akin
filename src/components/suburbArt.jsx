import { memo } from 'react';
import { SOLD, clamp, pop } from './sceneMath.js';
import { moneyShort } from '../lib/format.js';

/*
 * The landing scene: seen from above, the view glides down a suburban street. Each house it passes
 * gets a top-down scan and its sold price.
 * PIN(live-data): the prices are sample sales.
 *
 * Built to stay smooth: everything that never moves (sky, sun, lawn, road, sidewalks) is a separate
 * picture that is drawn once; the moving picture on top has no blur filters, far houses skip
 * their fine detail, and each part of a passing house stops being drawn once it is out of the picture.
 */

/* ---------- Camera: a point (x across, y up, z ahead) in metres maps to the 800 × 460 picture ---------- */
const F = 380, CX = 400, CY = 270, CAM_H = 7.5, PITCH = (27 * Math.PI) / 180;
const SP = Math.sin(PITCH), CP = Math.cos(PITCH);
const HY = CY - F * Math.tan(PITCH); // the horizon's height in the picture
const SKY_SHIFT = HY - 178; // the sky art is drawn for a horizon at 178
const depth = (y, z) => z * CP - (y - CAM_H) * SP;
const CURB_H = 0.18; // everything beyond the road sits on top of the kerb
/**
 * Like an architectural photo taken with a shift lens: the camera looks down at the street, but
 * walls stay upright instead of leaning out toward the edges. A point is placed above the spot on
 * the ground beneath it, raised by its height at that distance.
 */
const proj = (x, y, z) => {
  if (Math.abs(x) > 3.6001) y += CURB_H;
  const zc = z * CP + CAM_H * SP, yc = -CAM_H * CP + z * SP; // the ground point below
  return [CX + (x * F) / zc, CY - (yc * F) / zc - (y * F * CP) / zc];
};
const pt = (q) => { const [x, y] = proj(...q); return `${x.toFixed(1)},${y.toFixed(1)}`; };
const poly = (...pts) => pts.map(pt).join(' ');
/** One path made of many straight segments: far cheaper to draw than one element per line. */
const segs = (list) => list.map(([a, b]) => `M${pt(a)}L${pt(b)}`).join('');
/** Many closed shapes as one path. */
const shapes = (list) => list.map((pts) => `M${pts.map(pt).join('L')}Z`).join('');

const SPEED = 8.5; // metres per second: an easy glide
const GAP = 7; // metres between one house and the next (they alternate sides, so 14 m along each side)
const SPAN = 8 * GAP; // the street repeats after this many metres
/**
 * A lot stays on the street until its fence has gone out of the picture, this many metres behind the
 * camera, and only then moves to the far end. Its house leaves the picture sooner, part by part.
 */
const PASSED = -7;
const FAR_END = PASSED + SPAN;
/** No part of a house shows closer than this (metres ahead): the edge of the picture cuts it off. */
const NEAREST = 5;
/** Nor any fence closer than this, so fences are cut short here. */
const FENCE_NEAREST = 4;
const SCAN_FAR = 30, SCAN_LEN = 9; // a house is scanned while it is this far ahead (metres)
/** Price tag size in picture units; the picture is shown at 80% of its column, so this keeps tags at their earlier on-screen size. */
const TAG_SIZE = 1.15 * (88 / 80);
const SCAN_START = 0.08; // how far into a house's scan window the sweep begins
const sweepAt = (scanP) => clamp((scanP - SCAN_START) / 0.6, 0, 1);

/* ---------- Street layout (metres from the centre line) ---------- */
const ROAD = 3.6, CURB = 3.75, WALK0 = 4.9, WALK1 = 6.2, HOUSE_X = 8.6;
const GL = 3.2; // garage length along the street
const D = 8; // house length along the street
const W = 9; // house depth away from the street
const GD = 6.5; // garage depth

const C = {
  sky: ['#f3eee9', '#f6f2ed', '#fbf8f4'], // the landing page's own background, so the sky has no edge
  sun: ['#ffc15e', '#ff8f2e', '#f46a1f'], sunGlow: '#ff9a3c', // a warm sunset orange
  hills: '#ebe4dc', hillsLine: '#ddd3c8', city: '#e8e1d9',
  lawn: '#285e2e', lawn2: '#235628', haze: '#f5f1ed',
  road: '#2b2628', dash: '#f6f3f0', curb: '#ece7e0', walk: '#e7e1d8', joint: '#cfc7bb', drive: '#ddd6cc',
  ink: '#2b2628', glass: '#f6d6a6', beam: '#d42a3c', tag: '#d42a3c',
  shrub: ['#1d4a24', '#245a2b', '#18401f'], planter: '#d8d0c4', gravel: '#a59f97',
  roof: '#57514e', roofEdge: '#2f2b2a', roofLine: '#48423f',
  you: { suit: '#d42a3c', suitD: '#a51d2e', hair: '#3a2418', pants: '#2c2f45', rim: '#ffffff', sole: '#d42a3c', skin: '#e0a27c', glow: '#ffd2cc' },
};

/** Oak and its darker stains only: [board colour, groove colour]. */
const WOOD = {
  oak: ['#c09a6b', '#a07f55'], honey: ['#b38858', '#936c43'], cedar: ['#a97a55', '#8a5f3f'],
  teak: ['#9a6e48', '#7b5536'], chestnut: ['#86603f', '#684830'], walnut: ['#755438', '#5a3f29'],
  espresso: ['#5b4130', '#432f22'],
};
/**
 * Eight houses with traditional gable roofs, each a different pair of oak tones: a two-storey main
 * block and a single-storey garage in front of it, both with the ridge running along the street.
 * `upper`: the upstairs windows, a ribbon or two tall panes. `frame`: window and metal colour.
 */
const STYLES = [
  { main: 'walnut', garage: 'oak', H: 5.8, upper: 'ribbon', frame: '#1d1a1c', door: '#c09a6b' },
  { main: 'oak', garage: 'espresso', H: 5.6, upper: 'pair', frame: '#1d1a1c', door: '#2b2628' },
  { main: 'honey', garage: 'walnut', H: 6.0, upper: 'pair', frame: '#3a3536', door: '#5b4130' },
  { main: 'cedar', garage: 'chestnut', H: 6.2, upper: 'ribbon', frame: '#1d1a1c', door: '#2b2628' },
  { main: 'chestnut', garage: 'honey', H: 5.6, upper: 'ribbon', frame: '#2b2628', door: '#9a6e48' },
  { main: 'teak', garage: 'oak', H: 5.8, upper: 'pair', frame: '#1d1a1c', door: '#432f22' },
  { main: 'espresso', garage: 'cedar', H: 6.0, upper: 'pair', frame: '#1d1a1c', door: '#c09a6b' },
  { main: 'oak', garage: 'teak', H: 5.6, upper: 'ribbon', frame: '#3a3536', door: '#2b2628' },
];
export const HOUSES = Array.from({ length: 8 }, (_, i) => ({ i, zw: 4 + i * GAP, side: i % 2 ? 1 : -1, st: STYLES[i] }));

/* ---------- The picture that never moves ---------- */
const rnd = (n) => ((Math.sin(n * 91.345) * 47453.5453) % 1 + 1) % 1;
const SKYLINE = Array.from({ length: 34 }, (_, i) => {
  const x = i * 24 + rnd(i + 900) * 8;
  return { x, w: 14 + rnd(i + 950) * 12, h: 8 + rnd(i + 990) * (Math.abs(x - 400) < 120 ? 14 : 34) };
});
const strip = (x0, x1) => poly([x0, 0, 1.2], [x1, 0, 1.2], [x1, 0, 300], [x0, 0, 300]);

export const Backdrop = memo(function Backdrop() {
  return (
    <svg viewBox="0 0 800 460" aria-hidden="true">
      <defs>
        <linearGradient id="sb-sky" x1="0" y1="0" x2="0" y2="1">{C.sky.map((c, i) => <stop key={i} offset={i / 2} stopColor={c} />)}</linearGradient>
        <linearGradient id="sb-sun" x1="0" y1="0" x2="0" y2="1">{C.sun.map((c, i) => <stop key={i} offset={i / 2} stopColor={c} />)}</linearGradient>
        <radialGradient id="sb-glow"><stop offset="0.4" stopColor={C.sunGlow} stopOpacity="0.55" /><stop offset="1" stopColor={C.sunGlow} stopOpacity="0" /></radialGradient>
        <linearGradient id="sb-lawn" gradientUnits="userSpaceOnUse" x1="0" y1={HY} x2="0" y2="460">
          <stop offset="0" stopColor={C.lawn} stopOpacity="0" /><stop offset="0.1" stopColor="#6e8f68" /><stop offset="0.35" stopColor={C.lawn} /><stop offset="1" stopColor="#214f26" />
        </linearGradient>
        {/* a fine, faint grain so the lawn reads as cut grass rather than flat paint */}
        <filter id="sb-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.8 1.7" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 0.06  0 0 0 0 0.2  0 0 0 0 0.08  2.6 0 0 0 -1.05" />
        </filter>
        <linearGradient id="sb-sides-g" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.18" stopColor="#fff" /><stop offset="0.82" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="sb-sides" maskUnits="userSpaceOnUse" x="0" y="-200" width="800" height="660"><rect y="-200" width="800" height="660" fill="url(#sb-sides-g)" /></mask>
        {/* the grain fades out toward the horizon, where real grass would be too far away to see */}
        <linearGradient id="sb-grain-g" gradientUnits="userSpaceOnUse" x1="0" y1={HY + 10} x2="0" y2={HY + 150}><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" /></linearGradient>
        <mask id="sb-grain-fade" maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="460"><rect width="800" height="460" fill="url(#sb-grain-g)" /></mask>
        <mask id="sb-stripes">
          <rect width="800" height="460" fill="#fff" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} y={140 + i * 11} width="800" height={0.6 + ((i * 11) / 77) * 7} fill="#000" />)}
        </mask>
      </defs>
      {/* No sky of its own: the page shows through, so the picture has no top or side edge. */}
      <g transform={`translate(0 ${SKY_SHIFT.toFixed(1)})`} mask="url(#sb-sides)">
        {/* the sun sets behind the street: nothing of it shows below the horizon */}
        <clipPath id="sb-above"><rect x="0" y="-400" width="800" height="578" /></clipPath>
        <g clipPath="url(#sb-above)">
          <circle cx="400" cy="156" r="48" fill="url(#sb-sun)" mask="url(#sb-stripes)" />
          <ellipse cx="400" cy="156" rx="150" ry={(156 + SKY_SHIFT - 2).toFixed(1)} fill="url(#sb-glow)" />{/* kept inside the picture so the glow is never cut flat */}
        </g>
        
        <path d="M0 178 L70 150 L130 166 L210 128 L290 168 L350 160 L400 172 L450 158 L520 134 L600 166 L690 140 L760 160 L800 152 V180 H0 Z" fill={C.hills} stroke={C.hillsLine} strokeWidth="1.5" />
        {SKYLINE.map((b, i) => <rect key={i} x={b.x} y={178 - b.h} width={b.w} height={b.h} fill={C.city} />)}
      </g>
      <rect y={HY} width="800" height={460 - HY} fill="url(#sb-lawn)" />
      <rect y={HY + 6} width="800" height={460 - HY - 6} fill="#000" filter="url(#sb-grain)" opacity="0.35" mask="url(#sb-grain-fade)" />
      {[-1, 1].map((s) => (
        <g key={s}>
          <polygon points={strip(s * WALK0, s * WALK1)} fill={C.walk} />
          <polygon points={poly([s * 3.25, 0, 1.2], [s * ROAD, 0, 1.2], [s * ROAD, 0, 300], [s * 3.25, 0, 300])} fill="#8c8681" />
          <polygon points={poly([s * ROAD, 0, 1.2], [s * ROAD, 0, 300], [s * ROAD, CURB_H, 300], [s * ROAD, CURB_H, 1.2])} fill="#c9c2b8" />
          <polygon points={poly([s * ROAD, CURB_H, 1.2], [s * CURB, 0, 1.2], [s * CURB, 0, 300], [s * ROAD, CURB_H, 300])} fill={C.curb} />
        </g>
      ))}
      <polygon points={strip(-3.25, 3.25)} fill={C.road} />
      {/* the far end of the street fades into the haze */}
      <rect y={HY - 2} width="800" height="26" fill="url(#sb-haze)" />
      <defs>
        <linearGradient id="sb-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.haze} stopOpacity="0.9" /><stop offset="1" stopColor={C.haze} stopOpacity="0" /></linearGradient>
      </defs>
    </svg>
  );
});

/* ---------- Pieces of a house ---------- */

/** A window on a face (`at(u, y)` gives the world point): metal frame, warm glass, a reflection, mullions. */
function Win({ at, u0, u1, y0, y1, frame, panes = 1, detail }) {
  const q = (u, y) => at(u, y);
  const f = 0.1;
  const out = [<polygon key="f" points={poly(q(u0, y0), q(u1, y0), q(u1, y1), q(u0, y1))} fill={frame} />,
    <polygon key="g" points={poly(q(u0 + f, y0 + f), q(u1 - f, y0 + f), q(u1 - f, y1 - f), q(u0 + f, y1 - f))} fill="url(#sb-glass)" />];
  if (detail) {
    const w = u1 - u0, h = y1 - y0;
    out.push(<polygon key="r" points={poly(q(u0 + w * 0.15, y1 - f), q(u0 + w * 0.42, y1 - f), q(u0 + w * 0.12, y0 + h * 0.25), q(u0 + f, y0 + h * 0.25), q(u0 + f, y1 - h * 0.35))} fill="#fff" opacity="0.28" />);
    const list = [];
    for (let k = 1; k < panes; k++) { const u = u0 + (w * k) / panes; list.push([q(u, y0 + f), q(u, y1 - f)]); }
    if (list.length) out.push(<path key="m" d={segs(list)} stroke={frame} strokeWidth={Math.max(1, (0.08 * F) / depth(y0, Math.max(at(u0, y0)[2], NEAREST)))} />);
  }
  return <g>{out}</g>;
}

/** Vertical slats (or horizontal boards) across a face, as one path. */
function Grain({ at, u0, u1, y0, y1, top, line, dir = 'v', z }) {
  const list = [];
  if (dir === 'v') for (let u = u0 + 0.28; u < u1 - 0.05; u += 0.28) list.push([at(u, y0), at(u, top ? top(u) : y1)]);
  else for (let y = y0 + 0.3; y < y1 - 0.05; y += 0.3) list.push([at(u0, y), at(u1, y)]);
  return <path d={segs(list)} stroke={line} strokeWidth={Math.max(0.5, (0.04 * F) / Math.max(z, NEAREST))} />;
}

/** The outline of each visible face of a house, in drawing order (far to near). */
function faces(h, Z) {
  const s = h.side, X = s * HOUSE_X, H = h.st.H;
  const EAVE = H - 0.5, RIDGE = EAVE + 2.6; // main block: walls up to the eaves, ridge along the street
  const GE = 3, GR = 4.4; // garage eaves and ridge
  const slopeM = (RIDGE - EAVE) / (W / 2), slopeG = (GR - GE) / (GD / 2);
  const topM = () => EAVE;
  const gable = (v) => EAVE + (RIDGE - EAVE) * (1 - Math.abs(v - W / 2) / (W / 2));
  const endM = (v, y) => [X + s * v, y, Z + GL];
  const wallM = (u, y) => [X, y, Z + u];
  const endG = (v, y) => [X + s * v, y, Z];
  const wallG = (u, y) => [X, y, Z + u];
  const O = 0.4; // roof overhang
  return {
    s, X, H, EAVE, RIDGE, GE, GR, slopeM, slopeG, topM, gable, endM, wallM, endG, wallG, O,
    polys: [
      [endM(0, 0), endM(W, 0), endM(W, EAVE), endM(W / 2, RIDGE), endM(0, EAVE)],
      [wallM(GL, 0), wallM(D, 0), wallM(D, EAVE), wallM(GL, EAVE)],
      // the street-facing slope of the main roof, with its overhang
      [[X - s * O, EAVE - O * slopeM, Z + GL - O], [X - s * O, EAVE - O * slopeM, Z + D + O], [X + s * (W / 2), RIDGE, Z + D + O], [X + s * (W / 2), RIDGE, Z + GL - O]],
      [endG(0, 0), endG(GD, 0), endG(GD, GE), endG(GD / 2, GR), endG(0, GE)],
      [wallG(0, 0), wallG(GL, 0), wallG(GL, GE), wallG(0, GE)],
      [[X - s * O, GE - O * slopeG, Z - O], [X - s * O, GE - O * slopeG, Z + GL], [X + s * (GD / 2), GR, Z + GL], [X + s * (GD / 2), GR, Z - O]],
    ],
  };
}
/** The house's box on screen, for the scan. */
function bounds(h, Z) {
  const pts = faces(h, Z).polys.flat().map((q) => proj(...q));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/** A kerbside mailbox pointing at the street, its door facing the road, and a red flag that rises after the scan. */
function Mailbox({ s, z, up }) {
  const L = 0.6, Wd = 0.24, Hs = 0.15, top = 1.02;
  const xc = s * 4.35, xa = xc - (s * L) / 2, xb = xc + (s * L) / 2;
  const r = Wd / 2;
  const arch = (xx) => Array.from({ length: 7 }, (_, i) => {
    const a = (Math.PI * i) / 6;
    return [xx, top + Hs + r * Math.sin(a), z - r * Math.cos(a)];
  });
  const door = arch(xa), back = arch(xb);
  const k = F / depth(top, z);
  const ew = Math.max(0.4, 0.012 * k);
  const piv = [xc + s * 0.06, top + Hs * 0.6, z + r + 0.015];
  const ang = (up * Math.PI) / 2;
  const tip = [piv[0] + s * Math.cos(ang) * 0.3, piv[1] + Math.sin(ang) * 0.3, piv[2]];
  const [gx, gy] = proj(xc, 0, z), [gx2, gy2] = proj(xc, top, z);
  const [px0, py0] = proj(...piv), [px1, py1] = proj(...tip);
  return (
    <g strokeLinejoin="round">
      <ellipse cx={gx} cy={gy} rx={0.35 * k} ry={0.1 * k} fill="#000" opacity="0.1" />
      <line x1={gx} y1={gy} x2={gx2} y2={gy2} stroke="#6d523c" strokeWidth={0.09 * k} strokeLinecap="round" />
      <line x1={px0} y1={py0} x2={px1} y2={py1} stroke="#d42a3c" strokeWidth={Math.max(2, 0.06 * k)} strokeLinecap="round" />
      <polygon points={poly([xa, top, z - r], [xb, top, z - r], [xb, top + Hs, z - r], [xa, top + Hs, z - r])} fill="#3f3b3a" stroke="#2a2627" strokeWidth={ew} />
      <polygon points={poly(...door, ...[...back].reverse())} fill="#5b5654" stroke="#2a2627" strokeWidth={ew} />
      <polygon points={poly([xa, top, z - r], ...door, [xa, top, z + r])} fill="#4a4544" stroke="#2a2627" strokeWidth={ew} />
    </g>
  );
}

/* ---------- White picket fence ---------- */
const FENCE_X = 6.55; // just behind the sidewalk
const PICKET = { w: 0.09, step: 0.16, h: 1.0, tip: 0.09 };
/**
 * A picket fence along a line: `at(a, y)` gives the world point `a` metres along it at height `y`.
 * Rails first (behind), then the pickets with pointed tops, each drawn as one path.
 */
function Fence({ at, runs, z, from = -Infinity }) {
  const rails = [], pickets = [];
  for (const [a0, a1] of runs) {
    if (a1 <= from) continue; // the part before `from` is out of the picture
    const r0 = Math.max(a0, from);
    for (const y of [0.28, 0.72]) rails.push([at(r0, y), at(a1, y), at(a1, y + 0.07), at(r0, y + 0.07)]);
    // pickets keep their places along the run as it is cut short
    const first = a0 + Math.max(0, Math.ceil((from - PICKET.w - a0) / PICKET.step)) * PICKET.step;
    for (let a = first; a + PICKET.w <= a1 + 1e-6; a += PICKET.step) {
      const b = a + PICKET.w;
      pickets.push([at(a, 0), at(b, 0), at(b, PICKET.h), at((a + b) / 2, PICKET.h + PICKET.tip), at(a, PICKET.h)]);
    }
  }
  if (!rails.length) return null;
  const ew = Math.max(0.4, (0.02 * F) / z);
  return (
    <g strokeLinejoin="round">
      <path d={shapes(rails)} fill="#e4ddd3" stroke="#bfb7ac" strokeWidth={ew} />
      <path d={shapes(pickets)} fill="#fbf9f5" stroke="#c4bcb1" strokeWidth={ew} />
    </g>
  );
}
/** Each lot's fence: along the sidewalk (open for the driveway and the front path) and down the lot line. */
function LotFence({ s, Z }) {
  return (
    <g>
      {Z > 6.8 && <Fence at={(v, y) => [s * v, y, Z - 3]} runs={[[FENCE_X, 18.5]]} z={Math.max(1, Z - 3)} />}
      <Fence at={(u, y) => [s * FENCE_X, y, Z + u]} runs={[[-3, 0.1], [3.1, 3.6], [5.0, 11]]} z={Math.max(Z + 4, FENCE_NEAREST)} from={FENCE_NEAREST - Z} />
    </g>
  );
}

function House({ h, Z, scanP }) {
  const st = h.st;
  const f = faces(h, Z);
  const { s, X, topM, gable, endM, wallM, endG, wallG, EAVE, RIDGE, GE, GR, slopeM, slopeG, O } = f;
  const near = Z < SCAN_FAR + 2; // fine detail only where it can be seen
  const zMid = Z + D / 2;
  const [mainFill, mainLine] = WOOD[st.main], [garFill, garLine] = WOOD[st.garage];
  const zl = Math.max(Z, NEAREST); // line weights: as thick as the nearest part that can show
  const ew = Math.max(0.5, (0.035 * F) / zl), cap = Math.max(1.2, (0.12 * F) / zl);
  const fog = clamp((FAR_END - Z) / 8, 0, 1); // fades in far away; stays solid as it passes
  // A passing house goes out of the side of the picture a part at a time (measured with `proj`,
  // with half a metre to spare); each part is skipped once it is gone.
  const show = {
    drive: Z > 2, garage: Z > 1.2, end: Z > 1.6, entry: Z > 0, porch: Z > -2,
    wall: Z > -3.2, planter: Z > -3.8, roof: Z > -4,
  };
  const frame = st.frame;
  const doorU0 = GL + 0.6, doorU1 = GL + 1.6;
  const shrubs = [];
  if (near) for (let u = GL + 2.7; u < D - 0.3; u += 0.62) shrubs.push(u);
  return (
    <g opacity={fog < 1 ? fog : undefined} strokeLinejoin="round">
      {/* ground: driveway, path */}
      {show.drive && <polygon points={poly([s * CURB, 0, Z + 0.3], [X, 0, Z + 0.3], [X, 0, Z + 2.9], [s * CURB, 0, Z + 2.9])} fill={C.drive} />}
      {near && show.drive && <path d={segs([[[s * WALK0, 0, Z + 0.3], [s * WALK0, 0, Z + 2.9]], [[s * WALK1, 0, Z + 0.3], [s * WALK1, 0, Z + 2.9]], [[s * CURB, 0, Z + 1.6], [X, 0, Z + 1.6]]])} stroke={C.joint} strokeWidth={ew} />}
      {near && show.entry && [6.3, 7.1, 7.9].map((x) => (
        <polygon key={x} points={poly([s * x, 0, Z + doorU0], [s * (x + 0.55), 0, Z + doorU0], [s * (x + 0.55), 0, Z + doorU1], [s * x, 0, Z + doorU1])} fill={C.walk} />
      ))}

      {/* main block: the end that shows above and beside the garage */}
      {show.end && (<>
      <polygon points={poly(...f.polys[0])} fill={mainFill} stroke={C.ink} strokeWidth={ew} />
      {near && <Grain at={endM} u0={0} u1={W} y0={0} top={gable} line={mainLine} z={Z + GL} />}
      <polygon points={poly(...f.polys[0])} fill="#000" opacity="0.06" />
      <Win at={endM} u0={0.5} u1={4.2} y0={3.6} y1={Math.min(5.3, topM(0) - 0.35, topM(4.2) - 0.35)} frame={frame} panes={3} detail={near} />
      <Win at={endM} u0={7} u1={8.5} y0={0.5} y1={2.5} frame={frame} panes={1} detail={near} />
      {/* a small window up in the gable */}
      <Win at={endM} u0={W / 2 - 0.55} u1={W / 2 + 0.55} y0={EAVE + 0.45} y1={EAVE + 1.35} frame={frame} panes={1} detail={near} />
      {/* the far rake of the roof, seen against the sky */}
      <polyline points={poly(endM(W / 2, RIDGE + 0.1), endM(W + O, EAVE - O * slopeM))} fill="none" stroke={C.roofEdge} strokeWidth={cap * 1.6} strokeLinecap="round" />
      </>)}

      {/* main block: the street side with the entry */}
      {show.wall && (<>
      <polygon points={poly(...f.polys[1])} fill={mainFill} stroke={C.ink} strokeWidth={ew} />
      {near && <Grain at={wallM} u0={GL} u1={D} y0={0} y1={topM(0)} line={mainLine} z={zMid} />}
      {st.upper === 'ribbon'
        ? <Win at={wallM} u0={GL + 0.4} u1={D - 0.4} y0={3.5} y1={Math.min(4.8, topM(0) - 0.3)} frame={frame} panes={4} detail={near} />
        : (
          <g>
            <Win at={wallM} u0={GL + 0.5} u1={GL + 1.9} y0={3.3} y1={Math.min(5.2, topM(0) - 0.3)} frame={frame} panes={1} detail={near} />
            <Win at={wallM} u0={GL + 2.6} u1={D - 0.5} y0={3.3} y1={Math.min(5.2, topM(0) - 0.3)} frame={frame} panes={2} detail={near} />
          </g>
        )}
      <Win at={wallM} u0={GL + 2.3} u1={D - 0.35} y0={0.35} y1={2.7} frame={frame} panes={3} detail={near} />
      </>)}
      {/* entry: door, sidelight, light, canopy */}
      {show.entry && (<>
      <polygon points={poly(wallM(doorU0, 0), wallM(doorU1, 0), wallM(doorU1, 2.4), wallM(doorU0, 2.4))} fill={st.door} stroke={frame} strokeWidth={cap * 0.6} />
      {near && <Win at={wallM} u0={doorU1 + 0.05} u1={doorU1 + 0.45} y0={0} y1={2.4} frame={frame} />}
      {near && (() => {
        const [hx, hy] = proj(...wallM(doorU0 + 0.15, 1.05)), [lx, ly] = proj(...wallM(doorU0 - 0.3, 2.0));
        const k = F / depth(1.5, Z + doorU0);
        return (
          <g>
            <line x1={hx} y1={hy - 0.25 * k} x2={hx} y2={hy + 0.25 * k} stroke="#d9d2ca" strokeWidth={Math.max(1, 0.05 * k)} strokeLinecap="round" />
            <circle cx={lx} cy={ly} r={Math.max(2.5, 0.28 * k)} fill="#ffd9a3" opacity="0.35" />
            <rect x={lx - 0.06 * k} y={ly - 0.12 * k} width={0.12 * k} height={0.24 * k} fill={C.ink} />
          </g>
        );
      })()}
      </>)}
      {show.porch && (<>
      <polygon points={poly(wallM(GL + 0.2, 2.75), wallM(GL + 2.2, 2.75), [X - s * 1.4, 2.75, Z + GL + 2.2], [X - s * 1.4, 2.75, Z + GL + 0.2])} fill={C.ink} />
      <polygon points={poly([X - s * 1.4, 2.75, Z + GL + 0.2], [X - s * 1.4, 2.75, Z + GL + 2.2], [X - s * 1.4, 2.6, Z + GL + 2.2], [X - s * 1.4, 2.6, Z + GL + 0.2])} fill="#1d1a1c" />
      </>)}
      {/* main roof: the street-facing slope, shingle courses, and solar panels on some houses */}
      {show.roof && (<>
      <polygon points={poly(...f.polys[2])} fill={C.roof} stroke={C.roofEdge} strokeWidth={cap * 0.8} />
      {near && <path d={segs([0.55, 1.1, 1.65, 2.2, 2.75, 3.3, 3.85].map((v) => [[X + s * v, EAVE + slopeM * v + 0.02, Z + GL - O], [X + s * v, EAVE + slopeM * v + 0.02, Z + D + O]]))} stroke={C.roofLine} strokeWidth={ew} />}
      {near && h.i % 3 !== 1 && (() => {
        const at = (v, u) => [X + s * v, EAVE + slopeM * v + 0.08, Z + u];
        const cells = [];
        for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
          const v0 = 1.0 + a * 1.75, u0 = GL + 0.6 + b * 2.1;
          cells.push(poly(at(v0, u0), at(v0 + 1.55, u0), at(v0 + 1.55, u0 + 1.9), at(v0, u0 + 1.9)));
        }
        return <g fill="#2f3d52" stroke="#8a9bb0" strokeWidth={ew}>{cells.map((c, k) => <polygon key={k} points={c} />)}</g>;
      })()}
      </>)}
      {/* planter with shrubs along the big window */}
      {near && show.planter && (
        <g>
          <polygon points={poly([X - s * 0.8, 0.45, Z + GL + 2.3], [X, 0.45, Z + GL + 2.3], [X, 0.45, Z + D - 0.2], [X - s * 0.8, 0.45, Z + D - 0.2])} fill="#c9c0b3" />
          <polygon points={poly([X - s * 0.8, 0, Z + GL + 2.3], [X - s * 0.8, 0, Z + D - 0.2], [X - s * 0.8, 0.45, Z + D - 0.2], [X - s * 0.8, 0.45, Z + GL + 2.3])} fill={C.planter} />
          {shrubs.map((u, k) => {
            const [bx, by] = proj(X - s * 0.4, 0.55, Z + u);
            const r = (0.36 * F) / depth(0.5, Z + u);
            return <circle key={u} cx={bx} cy={by} r={r} fill={C.shrub[(k + h.i) % 3]} />;
          })}
        </g>
      )}

      {/* garage: gable end, street side with the door, then its roof */}
      {show.garage && (<>
      <polygon points={poly(...f.polys[3])} fill={garFill} stroke={C.ink} strokeWidth={ew} />
      {near && <Grain at={endG} u0={0} u1={GD} y0={0} top={(v) => GE + (GR - GE) * (1 - Math.abs(v - GD / 2) / (GD / 2))} line={garLine} z={Z} />}
      <polygon points={poly(...f.polys[3])} fill="#000" opacity="0.06" />
      <Win at={endG} u0={1.2} u1={5.2} y0={1.8} y1={2.5} frame={frame} panes={3} detail={near} />
      <polygon points={poly(...f.polys[4])} fill={garFill} stroke={C.ink} strokeWidth={ew} />
      {near && <Grain at={wallG} u0={0} u1={GL} y0={0} y1={GE} line={garLine} z={Z + GL / 2} />}
      <polygon points={poly(wallG(0.3, 0), wallG(2.9, 0), wallG(2.9, 2.4), wallG(0.3, 2.4))} fill={frame} />
      <polygon points={poly(wallG(0.4, 0), wallG(2.8, 0), wallG(2.8, 2.3), wallG(0.4, 2.3))} fill="#4a3c33" />
      {near && <Grain at={wallG} u0={0.4} u1={2.8} y0={0} y1={2.3} line="#000" dir="h" z={Z + 1.6} />}
      <polyline points={poly(endG(GD / 2, GR + 0.1), endG(GD + O, GE - O * slopeG))} fill="none" stroke={C.roofEdge} strokeWidth={cap * 1.4} strokeLinecap="round" />
      <polygon points={poly(...f.polys[5])} fill={C.roof} stroke={C.roofEdge} strokeWidth={cap * 0.8} />
      {near && <path d={segs([0.55, 1.1, 1.65, 2.2, 2.75].map((v) => [[X + s * v, GE + slopeG * v + 0.02, Z - O], [X + s * v, GE + slopeG * v + 0.02, Z + GL]]))} stroke={C.roofLine} strokeWidth={ew} />}
      </>)}

      <LotFence s={s} Z={Z} />
      {Z > 4 && <Mailbox s={s} z={Z - 0.7} up={clamp((SCAN_FAR - SCAN_LEN * 0.72 - Z + 0.6) / 1.2, 0, 1)} />}
      {scanP > SCAN_START && scanP < 0.8 && <Sweep h={h} Z={Z} f={f} scanP={scanP} />}
    </g>
  );
}

/** The scan: a red line that moves from the top of the house to the ground, leaving a soft tint. */
function Sweep({ h, Z, f, scanP }) {
  const b = bounds(h, Z);
  const y = b.y0 + (b.y1 - b.y0) * sweepAt(scanP);
  const fade = clamp((0.8 - scanP) / 0.1, 0, 1);
  return (
    <g opacity={fade}>
      <clipPath id={`sb-face-${h.i}`}>{f.polys.map((p, i) => <polygon key={i} points={poly(...p)} />)}</clipPath>
      <g clipPath={`url(#sb-face-${h.i})`}>
        <rect x={b.x0} y={b.y0} width={b.x1 - b.x0} height={Math.max(0, y - b.y0)} fill="url(#sb-sweep)" />
        <line x1={b.x0} x2={b.x1} y1={y} y2={y} stroke={C.beam} strokeWidth="14" opacity="0.35" />
        <line x1={b.x0} x2={b.x1} y1={y} y2={y} stroke={C.beam} strokeWidth="4.5" />
      </g>
      {/* the house being scanned is outlined in red */}
      <path d={shapes(f.polys)} fill="none" stroke={C.beam} strokeWidth="2.2" strokeLinejoin="round" />
    </g>
  );
}

function Tag({ price, scale }) {
  if (scale <= 0.01) return null;
  const text = moneyShort(price);
  const w = text.length * 7.8 + 24;
  return (
    <g transform={`scale(${scale.toFixed(3)})`}>
      <rect x={-w / 2} y="-36" width={w} height="27" rx="13.5" fill={C.tag} />
      <path d="M-6 -9.5 L0 -2 L6 -9.5 Z" fill={C.tag} />
      <text y="-18" textAnchor="middle" fill="#fff" style={{ font: '700 13.5px var(--font)' }}>{text}</text>
    </g>
  );
}

function Sparkles({ p }) {
  return (
    <g fill={C.beam} opacity={1 - p}>
      {[-150, -30, -110, -70].map((a, i) => {
        const r = (a * Math.PI) / 180, d = 24 + p * 34;
        return <path key={i} transform={`translate(${(Math.cos(r) * d * 1.4).toFixed(1)} ${(-22 + Math.sin(r) * d).toFixed(1)}) scale(${(1 - p * 0.5).toFixed(2)})`} d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z" />;
      })}
    </g>
  );
}

/** Everything that moves at time `t`, as two pictures: the street, and the price tags. */
export function frame(t) {
  const cz = (t * SPEED) % SPAN;
  const houses = HOUSES.map((h) => ({ h, Z: ((((h.zw - cz - PASSED) % SPAN) + SPAN) % SPAN) + PASSED })).sort((a, b) => b.Z - a.Z);
  const scanning = houses.find(({ Z }) => Z > SCAN_FAR - SCAN_LEN && Z < SCAN_FAR);
  const scanP = scanning ? (SCAN_FAR - scanning.Z) / SCAN_LEN : 0;

  const dashes = [], joints = [];
  for (let m = 0; m < 12; m++) {
    const z = m * 4 + 1.5 - (cz % 4);
    if (z >= 1.3) dashes.push(poly([-0.1, 0, z], [0.1, 0, z], [0.1, 0, z + 1.8], [-0.1, 0, z + 1.8]));
  }
  for (let m = 0; m < 30; m++) {
    const z = m * 1.5 + 1.3 - (cz % 1.5);
    if (z >= 1.3) for (const s of [-1, 1]) joints.push([[s * WALK0, 0, z], [s * WALK1, 0, z]]);
  }

  const main = (
    <g>
      <defs>
        <linearGradient id="sb-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dbe4e8" /><stop offset="0.55" stopColor="#a9bcc6" /><stop offset="1" stopColor="#7e95a1" /></linearGradient>
        <linearGradient id="sb-sweep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C.beam} stopOpacity="0.3" /><stop offset="1" stopColor={C.beam} stopOpacity="0.78" /></linearGradient>
      </defs>
      <path d={segs(joints)} stroke={C.joint} strokeWidth="1" />
      {dashes.map((d, i) => <polygon key={i} points={d} fill={C.dash} opacity="0.9" />)}
      {houses.map(({ h, Z }) => <House key={h.i} h={h} Z={Z} scanP={scanning && scanning.h === h ? scanP : 0} />)}
    </g>
  );
  // The price stays up from the scan until its house goes out of the picture, at a size that
  // reads. It is held below the top edge, and leaves by the side along with its house.
  const tags = houses.map(({ h, Z }) => {
    const p = (SCAN_FAR - Z) / SCAN_LEN;
    const scale = TAG_SIZE * pop(clamp(p, 0, 1), 0.72, 0.2);
    if (scale <= 0.01) return null;
    // centred over the roof ridge, a little above it
    const { RIDGE } = faces(h, Z);
    let [tx, ty] = proj(h.side * (HOUSE_X + W / 2), RIDGE + 0.7, Z + (GL + D) / 2);
    if (tx < -80 || tx > 880) return null; // gone out of the side with its house
    ty = clamp(ty, 62, 400);
    return (
      <g key={h.i} transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)})`}>
        {p > 0.72 && p < 0.95 && <Sparkles p={(p - 0.72) / 0.23} />}
        <Tag price={SOLD[h.i % 4].price} scale={scale} />
      </g>
    );
  });
  return { main, tags };
}

