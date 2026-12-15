import { CHASE_HOUSES, SOLD, SPAN, RealtorBack, bump, clamp, pop, useClock } from './LandingScenes.jsx';
import { moneyShort } from '../lib/format.js';
import Runner from './Runner.jsx';

/*
 * Sci-fi takes on the chase scene (behind the realtor, running down the street, scanning houses).
 * Preview at /#neon, /#holo and /#cyber. One scene, three themes.
 * PIN(live-data): the prices and figures are sample sales.
 */

/*
 * The camera: up behind the realtor and tilted down, so the view looks over her onto the street and
 * the rooftops. A point (x across, y up, z ahead) in metres maps to the 800 × 460 picture.
 */
const F = 380, CX = 400, CY = 236, CAM_H = 4.3, PITCH = (17 * Math.PI) / 180;
const SP = Math.sin(PITCH), CP = Math.cos(PITCH);
const HY = CY - F * Math.tan(PITCH); // the horizon's height in the picture
const SKY_SHIFT = HY - 178; // the sky art is drawn for a horizon at 178
const depth = (y, z) => z * CP - (y - CAM_H) * SP;
const proj = (x, y, z) => {
  const dy = y - CAM_H, zc = z * CP - dy * SP, yc = dy * CP + z * SP;
  return [CX + (x * F) / zc, CY - (yc * F) / zc];
};
const poly = (...pts) => pts.map((q) => proj(...q).map((n) => n.toFixed(1)).join(',')).join(' ');
const RUNNER_Z = 4.5; // how far ahead of the camera she runs

const THEMES = {
  /** Akin's own colours: warm paper, ink, brand red, and the app's green for sold prices. */
  brand: {
    sky: ['#f4cfc8', '#fbe6df', '#fff7f1'], stars: false,
    sun: { stops: ['#ff7a6b', '#d42a3c', '#a51d2e'], stripes: true, r: 70 },
    hills: { fill: '#f1dcd5', stroke: '#e6b3ac' },
    ground: '#f3eee9', grid: '#b9ab9c', gridOpacity: 0.3,
    road: '#2b2628', edge: '#d42a3c', dash: '#f6f3f0',
    house: { wall: '#fffdfa', side: '#ece2d9', roof: '#3a3335', stroke: ['#d42a3c', '#3a3335'], window: '#ffcf8a', glow: 0.7 }, materials: true,
    lamp: '#d42a3c',
    tag: { fill: '#2e6b55', stroke: '#2e6b55', text: '#ffffff' },
    beam: '#d42a3c', flash: '#ffffff',
    you: { suit: '#d42a3c', suitD: '#a51d2e', hair: '#3a2418', pants: '#2c2f45', rim: '#ffffff', sole: '#d42a3c', skin: '#e0a27c', glow: '#ffd2cc' },
    palms: true, skyline: true, streaks: true, sparkle: true, scrollStripes: true,
    palm: { rim: '#4a3c32', trunk: '#8b6a4e', frond: '#5f8a5a' }, city: { fill: '#e8d3cb', win: '#ffffff', win2: '#d42a3c' },
    streak: '#d42a3c', horizon: '#d42a3c', sunGlow: '#ff7a6b', sparkleColor: '#d42a3c',
    edge: null, streaks: false, palms: false, mailboxes: true, eyeScan: true,
  },
  /** Synthwave night: magenta and cyan neon, a striped sunset, a glowing grid. */
  neon: {
    sky: ['#0b0221', '#2a0845', '#7a1a6b'], stars: true,
    sun: { stops: ['#ffd319', '#ff2975', '#8c1eff'], stripes: true, r: 70 },
    hills: { fill: '#14052e', stroke: '#ff2bd6' },
    ground: '#0d0221', grid: '#ff2bd6', gridOpacity: 0.55,
    road: '#07010f', edge: '#00f0ff', dash: '#00f0ff',
    house: { wall: '#170a33', side: '#1e0c42', roof: '#10062a', stroke: ['#00f0ff', '#ff2bd6'], window: '#ffd319', glow: 2.2 },
    lamp: '#00f0ff',
    tag: { fill: 'rgba(0, 240, 255, 0.16)', stroke: '#00f0ff', text: '#e9fdff' },
    beam: '#00f0ff', flash: '#00f0ff',
    you: { suit: '#ff2975', suitD: '#c4125a', hair: '#1a0b2e', pants: '#2a1458', rim: '#00f0ff', sole: '#00f0ff', trim: '#7ff6ff' },
    palms: true, skyline: true, streaks: true, sparkle: true, scrollStripes: true,
    palm: { rim: '#ff2bd6', trunk: '#1a0b2e', frond: '#39ff9f' }, city: { fill: '#1b0a3a', win: '#ffd319', win2: '#00f0ff' },
    streak: '#00f0ff', horizon: '#ff2bd6', sunGlow: '#ff2975',
  },
  /** Bright future day: vivid sky, glassy white homes, holographic tags. */
  holo: {
    sky: ['#00b4ff', '#7b5cff', '#ff7ac8'], stars: false,
    sun: { stops: ['#ffffff', '#fff2a8', '#ffb3e0'], stripes: false, r: 70, halo: true },
    hills: { fill: 'rgba(255, 255, 255, 0.28)', stroke: 'rgba(255, 255, 255, 0.85)' },
    ground: '#e8f6ff', grid: '#38c6ff', gridOpacity: 0.45,
    road: '#1d2147', edge: '#5ee7ff', dash: '#ff7ac8',
    house: { wall: '#ffffff', side: '#dcefff', roof: '#2b2f6b', stroke: ['#38c6ff', '#9b7bff'], window: '#7ef9ff', glow: 1.4 },
    lamp: '#ff7ac8',
    tag: { fill: 'rgba(123, 92, 255, 0.82)', stroke: '#c9b8ff', text: '#ffffff' },
    beam: '#ff7ac8', flash: '#7ef9ff',
    you: { suit: '#ff3d6e', suitD: '#c81e4d', hair: '#2a1a3e', pants: '#26296b', rim: '#ffffff' },
  },
  /** Cyber HUD: black, Akin red lasers, targeting brackets and data readouts. */
  cyber: {
    sky: ['#040406', '#12050a', '#3d0a17'], stars: true,
    sun: { ring: true, stops: ['#ff2d55', '#ff2d55', '#ff2d55'], r: 84 },
    hills: { fill: '#0a0508', stroke: '#ff2d55' },
    ground: '#060609', grid: '#ff2d55', gridOpacity: 0.4,
    road: '#0b0b10', edge: '#ff2d55', dash: '#ffffff',
    house: { wall: '#0f0f15', side: '#15151d', roof: '#09090d', stroke: ['#ff2d55', '#ff2d55'], window: '#ff8aa3', glow: 1.8 },
    lamp: '#ff2d55',
    tag: { fill: '#ff2d55', stroke: '#ff9db1', text: '#ffffff' },
    beam: '#ff2d55', flash: '#ff2d55', hud: true, laser: true,
    you: { suit: '#ff2d55', suitD: '#b3132f', hair: '#16090d', pants: '#1c1c26', rim: '#ff9db1' },
  },
};

const rnd = (n) => ((Math.sin(n * 91.345) * 47453.5453) % 1 + 1) % 1;
const STARS = Array.from({ length: 60 }, (_, i) => ({ x: rnd(i) * 800, y: rnd(i + 300) * 105, r: 0.6 + rnd(i + 600) * 1.4 }));

/** A synthwave palm: dark trunk, neon fronds that sway a little. */
function Palm({ s, z, t, th }) {
  const [bx, by] = proj(s * 4.7, 0, z);
  const [tx, ty] = proj(s * 4.4, 3.6, z);
  const k = F / z;
  const sway = Math.sin(t * 1.3) * 0.06 * k;
  const fronds = [-150, -115, -80, -40, -5, 25].map((a) => {
    const r = (a * Math.PI) / 180, len = (1.15 + Math.cos(r * 2) * 0.2) * k;
    const ex = tx + Math.cos(r) * len + sway, ey = ty + Math.sin(r) * len * 0.5 + 0.55 * k;
    return `M${tx.toFixed(1)} ${ty.toFixed(1)} Q${(tx + Math.cos(r) * len * 0.55).toFixed(1)} ${(ty - 0.3 * k).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  });
  return (
    <g filter={`url(#glow-${th.key})`} strokeLinecap="round" fill="none">
      <path d={`M${bx} ${by} Q${bx + s * 0.3 * k} ${(by + ty) / 2} ${tx} ${ty}`} stroke={th.palm.rim} strokeWidth={0.16 * k} />
      <path d={`M${bx} ${by} Q${bx + s * 0.3 * k} ${(by + ty) / 2} ${tx} ${ty}`} stroke={th.palm.trunk} strokeWidth={0.1 * k} />
      {fronds.map((d, i) => <path key={i} d={d} stroke={th.palm.frond} strokeWidth={0.08 * k} />)}
    </g>
  );
}

/** Four little stars bursting out from a price tag as it appears. */
function Sparkles({ p, color }) {
  return (
    <g fill={color} opacity={1 - p}>
      {[-150, -30, -110, -70].map((a, i) => {
        const r = (a * Math.PI) / 180, d = 24 + p * 34;
        const x = Math.cos(r) * d * 1.4, y = -22 + Math.sin(r) * d;
        return <path key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(1 - p * 0.5).toFixed(2)})`} d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z" />;
      })}
    </g>
  );
}

const SKYLINE = Array.from({ length: 34 }, (_, i) => {
  const x = i * 24 + rnd(i + 900) * 8;
  return { x, w: 14 + rnd(i + 950) * 12, h: 8 + rnd(i + 990) * (Math.abs(x - 400) < 120 ? 14 : 34), lit: rnd(i + 1200) };
});
const STREAKS = Array.from({ length: 16 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (3.9 + rnd(i + 70) * 1.4), z: rnd(i + 140) * 40, y: 0.05 + rnd(i + 210) * 0.4 }));

function HoloTag({ price, scale, th, extra }) {
  if (scale <= 0.01) return null;
  const text = `Sold ${moneyShort(price)}`;
  const w = text.length * 7.8 + 24;
  return (
    <g transform={`scale(${scale.toFixed(3)})`} filter={`url(#glow-${th.key})`}>
      <rect x={-w / 2} y="-36" width={w} height="27" rx={th.hud ? 3 : 13.5} fill={th.tag.fill} stroke={th.tag.stroke} strokeWidth="1.5" />
      <path d="M-6 -9 L0 -1 L6 -9" fill="none" stroke={th.tag.stroke} strokeWidth="1.5" />
      <text y="-18" textAnchor="middle" fill={th.tag.text} style={{ font: '700 13.5px var(--font)' }}>{text}</text>
      {extra && extra.map((line, i) => (
        <text key={i} y={-60 + i * 13} textAnchor="middle" fill={th.tag.stroke} style={{ font: '600 10.5px ui-monospace, Menlo, monospace', letterSpacing: '0.06em' }}>{line}</text>
      ))}
    </g>
  );
}

/* ---------- Houses in mixed woods (the brand theme) ---------- */
const MATS = {
  oak: { kind: 'wood', fill: '#c9a77c', line: '#a88a63' },
  walnut: { kind: 'wood', fill: '#8b6a4e', line: '#6d523c' },
  cedar: { kind: 'wood', fill: '#b28462', line: '#8f674b' },
  ash: { kind: 'wood', fill: '#e6dfd3', line: '#cbc2b3' },
  pine: { kind: 'wood', fill: '#e2cda3', line: '#c4ad82' },
  teak: { kind: 'wood', fill: '#a07650', line: '#7f5c3d' },
  redwood: { kind: 'wood', fill: '#a3634c', line: '#804a37' },
  charred: { kind: 'wood', fill: '#4a403b', line: '#2f2926' },
  weathered: { kind: 'wood', fill: '#bdb4a7', line: '#9d9488' },
  maple: { kind: 'wood', fill: '#d8bb8f', line: '#b99c70' },
};
/**
 * Every house is a different mix of woods: siding direction (h = lap siding, v = board and batten),
 * a lower band, a contrasting gable, trim, shutters, and roof.
 */
const STYLES = [
  { type: 'gable', wall: 'oak', dir: 'h', base: 'walnut', trim: '#f4efe6', shutters: '#6d523c', roof: '#4b4745', H: 3.2, R: 2.2, box: true },
  { type: 'gable', wall: 'charred', dir: 'v', gableWood: 'cedar', trim: '#d8bb8f', roof: '#5a5552', H: 3.3, R: 2.6, flue: true },
  { type: 'flat', wall: 'cedar', dir: 'v', accent: 'ash', trim: '#3a3536', roof: '#3a3536', H: 3.4 },
  { type: 'gable', wall: 'ash', dir: 'h', base: 'teak', trim: '#ffffff', shutters: '#8f674b', roof: '#6b625b', H: 3.1, R: 2.3, box: true },
  { type: 'gable', wall: 'redwood', dir: 'h', gableWood: 'pine', trim: '#f4efe6', roof: '#3a3536', H: 3.5, R: 1.9 },
  { type: 'gable', wall: 'pine', dir: 'v', base: 'walnut', trim: '#4a403b', shutters: '#4a403b', roof: '#4b4745', H: 3.2, R: 2.4, flue: true },
  { type: 'flat', wall: 'teak', dir: 'h', accent: 'charred', trim: '#e6dfd3', roof: '#3a3536', H: 3.1 },
  { type: 'gable', wall: 'weathered', dir: 'h', base: 'cedar', gableWood: 'maple', trim: '#ffffff', shutters: '#a3634c', roof: '#5c4b3f', H: 3.3, R: 2.2, box: true },
];
export const houseShape = (i) => {
  const st = STYLES[i % STYLES.length];
  return { H: st.H, R: st.type === 'flat' ? 0.35 : st.R };
};

/**
 * Wood grain for one flat face. `at(u, y)` gives the world point `u` along the face and `y` up it.
 * Lap siding (`dir` h) draws boards across, between `width(y)`; board and batten (`dir` v) draws
 * battens up to `topAt(u)`.
 */
function Texture({ at, U, y0, y1, width = () => [0, U], topAt = () => y1, mat, z, dir = 'h' }) {
  const m = MATS[mat];
  const sw = Math.max(0.4, (0.035 * F) / z);
  const L = (a, b, key, w = sw) => {
    const p = proj(...a), q = proj(...b);
    return <line key={key} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} strokeWidth={w} />;
  };
  const out = [];
  if (dir === 'v') {
    for (let u = 0.32, k = 0; u < U - 0.1; u += 0.32, k++) {
      const top = Math.min(y1, topAt(u));
      if (top - y0 > 0.1) out.push(L(at(u, y0), at(u, top), k, sw * 1.8));
    }
  } else {
    for (let y = y0 + 0.24, k = 0; y < y1 - 0.05; y += 0.24, k++) {
      const [a, b] = width(y);
      if (b - a > 0.2) out.push(L(at(a, y), at(b, y), k));
    }
  }
  return <g stroke={m.line}>{out}</g>;
}

/** A window: trim surround and sill, dark frame, warm glass, mullion and transom, optional shutters. */
function Pane({ at, u0, u1, v0, v1, z, glass = '#ffd9a3', trim, shutters, box }) {
  const q = (u, v) => proj(...at(u, v));
  const ring = (a, b, c, d) => [q(a, c), q(b, c), q(b, d), q(a, d)].map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
  const i = 0.09, lw = Math.max(0.6, (0.06 * F) / z);
  const [mx0, my0] = q((u0 + u1) / 2, v0 + i), [mx1, my1] = q((u0 + u1) / 2, v1 - i);
  const ty = v0 + (v1 - v0) * 0.62;
  const [tx0, ty0] = q(u0 + i, ty), [tx1, ty1] = q(u1 - i, ty);
  const sw = (u1 - u0) * 0.36;
  const shutter = (a, b) => (
    <g>
      <polygon points={ring(a, b, v0, v1)} fill={shutters} stroke="#2a2627" strokeOpacity="0.4" strokeWidth={lw * 0.6} />
      {[0.2, 0.4, 0.6, 0.8].map((k) => {
        const [x0, y0] = q(a + 0.05, v0 + (v1 - v0) * k), [x1, y1] = q(b - 0.05, v0 + (v1 - v0) * k);
        return <line key={k} x1={x0} y1={y0} x2={x1} y2={y1} stroke="#000" strokeOpacity="0.25" strokeWidth={lw * 0.6} />;
      })}
    </g>
  );
  return (
    <g>
      {shutters && shutter(u0 - 0.12 - sw, u0 - 0.12)}
      {shutters && shutter(u1 + 0.12, u1 + 0.12 + sw)}
      {trim && <polygon points={ring(u0 - 0.1, u1 + 0.1, v0 - 0.1, v1 + 0.12)} fill={trim} />}
      <polygon points={ring(u0, u1, v0, v1)} fill="#3a3536" />
      <polygon points={ring(u0 + i, u1 - i, v0 + i, v1 - i)} fill={glass} />
      <line x1={mx0} y1={my0} x2={mx1} y2={my1} stroke="#3a3536" strokeWidth={lw} />
      {v1 - v0 > 0.9 && <line x1={tx0} y1={ty0} x2={tx1} y2={ty1} stroke="#3a3536" strokeWidth={lw} />}
      {trim && <polygon points={ring(u0 - 0.2, u1 + 0.2, v0 - 0.2, v0 - 0.08)} fill={trim} stroke="#000" strokeOpacity="0.2" strokeWidth={lw * 0.5} />}
      {box && (
        <g>
          <polygon points={ring(u0 - 0.05, u1 + 0.05, v0 - 0.55, v0 - 0.22)} fill="#6d523c" />
          {Array.from({ length: 7 }, (_, k) => {
            const [fx, fy] = q(u0 + ((u1 - u0) * (k + 0.5)) / 7, v0 - 0.18);
            return <circle key={k} cx={fx} cy={fy} r={Math.max(0.8, (0.1 * F) / z)} fill={k % 3 === 1 ? '#d42a3c' : '#7f9b6a'} />;
          })}
        </g>
      )}
    </g>
  );
}

function MaterialBody({ h, X, s, W, D, Z }) {
  const st = STYLES[h.i % STYLES.length];
  const { H, R } = houseShape(h.i);
  const wall = MATS[st.wall], base = st.base && MATS[st.base], accent = st.accent && MATS[st.accent];
  const BH = base ? 0.95 : 0;
  const front = (u, y) => [X + s * u, y, Z];
  const side = (u, y) => [X, y, Z + u];
  const gable = st.type === 'gable';
  const top = gable ? H : H + R;
  const frontPts = gable
    ? [[X, 0, Z], [X + s * W, 0, Z], [X + s * W, H, Z], [X + (s * W) / 2, H + R, Z], [X, H, Z]]
    : [[X, 0, Z], [X + s * W, 0, Z], [X + s * W, H + R, Z], [X, H + R, Z]];
  const gableWidth = (y) => (y <= H ? [0, W] : [(W / 2) * ((y - H) / R), W - (W / 2) * ((y - H) / R)]);
  const gableTop = (u) => (gable ? H + R * (1 - Math.abs(u - W / 2) / (W / 2)) : H + R);
  const edge = '#3a3536';
  const ew = Math.max(0.5, (0.04 * F) / Z);
  const trimW = Math.max(1, (0.14 * F) / Z);
  const ov = 0.35; // eave overhang toward the street
  return (
    <g strokeLinejoin="round">
      <polygon points={poly([X - s * 0.9, 0, Z - 1.2], [X + s * (W + 1.5), 0, Z - 1.2], [X + s * (W + 1.5), 0, Z + D + 1.2], [X - s * 0.9, 0, Z + D + 1.2])} fill="#dfe0cc" />
      <polygon points={poly([X - s * 0.9, 0, Z + 2.3], [X, 0, Z + 2.3], [X, 0, Z + 3.2], [X - s * 0.9, 0, Z + 3.2])} fill="#e9e2d6" />
      {/* street-facing side */}
      <polygon points={poly(side(0, 0), side(D, 0), side(D, top), side(0, top))} fill={wall.fill} stroke={edge} strokeWidth={ew} />
      <Texture at={side} U={D} y0={BH} y1={top} mat={st.wall} dir={st.dir} z={Z + D / 2} />
      {base && <polygon points={poly(side(0, 0), side(D, 0), side(D, BH), side(0, BH))} fill={base.fill} />}
      {base && <Texture at={side} U={D} y0={0} y1={BH} mat={st.base} dir={st.dir === 'h' ? 'v' : 'h'} z={Z + D / 2} />}
      {accent && <polygon points={poly(side(D * 0.55, 0), side(D, 0), side(D, top), side(D * 0.55, top))} fill={accent.fill} />}
      {accent && <Texture at={(u, y) => side(D * 0.55 + u, y)} U={D * 0.45} y0={0} y1={top} mat={st.accent} dir={st.dir === 'h' ? 'v' : 'h'} z={Z + D / 2} />}
      <polygon points={poly(side(0, 0), side(D, 0), side(D, top), side(0, top))} fill="#000" opacity="0.07" />
      <polygon points={poly(side(0, top - 0.35), side(D, top - 0.35), side(D, top), side(0, top))} fill="#000" opacity="0.14" />
      <Pane at={side} u0={0.7} u1={1.8} v0={1.1} v1={2.3} z={Z + 1.3} trim={st.trim} />
      {/* front door: trim, panels, knob, light, awning and step */}
      <Pane at={side} u0={2.35} u1={3.15} v0={0} v1={2.15} z={Z + 2.7} glass="#6b523d" trim={st.trim} />
      {(() => {
        const [kx, ky] = proj(...side(3.0, 1.05)), [lx, ly] = proj(...side(3.45, 1.8));
        const k = F / depth(1, Z + 3);
        return (
          <g>
            <circle cx={kx} cy={ky} r={Math.max(0.8, 0.05 * k)} fill="#e8c46a" />
            <circle cx={lx} cy={ly} r={Math.max(1.4, 0.1 * k)} fill="#ffd9a3" />
            <circle cx={lx} cy={ly} r={Math.max(3, 0.3 * k)} fill="#ffd9a3" opacity="0.3" />
          </g>
        );
      })()}
      <polygon points={poly(side(2.05, 2.5), side(3.45, 2.5), [X - s * 0.7, 2.25, Z + 3.45], [X - s * 0.7, 2.25, Z + 2.05])} fill={st.roof} stroke={edge} strokeWidth={ew} />
      <polygon points={poly([X - s * 0.7, 2.25, Z + 2.05], [X - s * 0.7, 2.25, Z + 3.45], [X - s * 0.7, 2.13, Z + 3.45], [X - s * 0.7, 2.13, Z + 2.05])} fill={st.trim} />
      <polygon points={poly([X - s * 0.5, 0.15, Z + 2.15], [X - s * 0.5, 0.15, Z + 3.35], [X, 0.15, Z + 3.35], [X, 0.15, Z + 2.15])} fill="#d8d0c4" />
      <polygon points={poly([X - s * 0.5, 0, Z + 2.15], [X - s * 0.5, 0, Z + 3.35], [X - s * 0.5, 0.15, Z + 3.35], [X - s * 0.5, 0.15, Z + 2.15])} fill="#bdb3a4" />
      {/* roof with an overhang, shingle courses, a ridge cap and a fascia board */}
      {gable ? (
        <g>
          <polygon points={poly([X - s * ov, H - 0.2, Z], [X - s * ov, H - 0.2, Z + D], [X + (s * W) / 2, H + R, Z + D], [X + (s * W) / 2, H + R, Z])} fill={st.roof} stroke={edge} strokeWidth={ew} />
          {[0.2, 0.4, 0.6, 0.8].map((k) => {
            const x = X - s * ov + s * (W / 2 + ov) * k, y = H - 0.2 + (R + 0.2) * k;
            return <polyline key={k} points={poly([x, y, Z], [x, y, Z + D])} fill="none" stroke="#000" strokeOpacity="0.2" strokeWidth={ew} />;
          })}
          <polyline points={poly([X + (s * W) / 2, H + R, Z], [X + (s * W) / 2, H + R, Z + D])} fill="none" stroke="#2a2627" strokeWidth={ew * 2.5} />
          <polyline points={poly([X - s * ov, H - 0.2, Z], [X - s * ov, H - 0.2, Z + D])} fill="none" stroke={st.trim} strokeWidth={trimW} />
        </g>
      ) : (
        <g>
          <polygon points={poly([X - s * ov, H + R, Z], [X - s * ov, H + R, Z + D], [X + s * W, H + R, Z + D], [X + s * W, H + R, Z])} fill={st.roof} stroke={edge} strokeWidth={ew} />
          <polygon points={poly([X - s * ov, H + R, Z], [X - s * ov, H + R, Z + D], [X - s * ov, H + R - 0.25, Z + D], [X - s * ov, H + R - 0.25, Z])} fill={st.trim} />
        </g>
      )}
      {st.flue && (() => {
        const cx = X + s * W * 0.68, cz = Z + D * 0.55, y0 = H + R * 0.5, y1 = H + R * 0.5 + 0.9;
        const [a, b] = [proj(cx, y0, cz), proj(cx, y1, cz)], k = F / depth(y1, cz);
        return (
          <g>
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#2a2627" strokeWidth={Math.max(1.5, 0.18 * k)} />
            <line x1={b[0] - 0.16 * k} y1={b[1]} x2={b[0] + 0.16 * k} y2={b[1]} stroke="#2a2627" strokeWidth={Math.max(1.5, 0.08 * k)} />
          </g>
        );
      })()}
      {/* front face */}
      <polygon points={poly(...frontPts)} fill={wall.fill} stroke={edge} strokeWidth={ew} />
      <Texture at={front} U={W} y0={BH} y1={H + R} width={gable ? gableWidth : undefined} topAt={gableTop} mat={st.wall} dir={st.dir} z={Z} />
      {gable && st.gableWood && (
        <g>
          <polygon points={poly(front(0, H), front(W / 2, H + R), front(W, H))} fill={MATS[st.gableWood].fill} />
          <Texture at={front} U={W} y0={H} y1={H + R} topAt={gableTop} mat={st.gableWood} dir="v" z={Z} />
          <polyline points={poly(front(0.1, H), front(W - 0.1, H))} fill="none" stroke={st.trim} strokeWidth={trimW} />
        </g>
      )}
      {base && <polygon points={poly(front(0, 0), front(W, 0), front(W, BH), front(0, BH))} fill={base.fill} stroke={edge} strokeWidth={ew} />}
      {base && <Texture at={front} U={W} y0={0} y1={BH} mat={st.base} dir={st.dir === 'h' ? 'v' : 'h'} z={Z} />}
      {base && <polyline points={poly(front(0, BH), front(W, BH))} fill="none" stroke={st.trim} strokeWidth={trimW * 0.7} />}
      {/* corner boards */}
      <polygon points={poly(front(0, 0), front(0.16, 0), front(0.16, top), front(0, top))} fill={st.trim} />
      <polygon points={poly(front(W - 0.16, 0), front(W, 0), front(W, top), front(W - 0.16, top))} fill={st.trim} />
      {gable && <polyline points={poly([X - s * ov, H - 0.2, Z], [X + (s * W) / 2, H + R + 0.15, Z], [X + s * (W + ov), H - 0.2, Z])} fill="none" stroke={st.roof} strokeWidth={Math.max(1, (0.24 * F) / Z)} strokeLinejoin="round" />}
      {gable && <polyline points={poly([X - s * (ov - 0.08), H - 0.32, Z], [X + (s * W) / 2, H + R - 0.02, Z], [X + s * (W + ov - 0.08), H - 0.32, Z])} fill="none" stroke={st.trim} strokeWidth={trimW * 0.8} strokeLinejoin="round" />}
      {gable ? (
        <g>
          <Pane at={front} u0={W * 0.2} u1={W * 0.4} v0={1.2} v1={2.4} z={Z} trim={st.trim} shutters={st.shutters} box={st.box} />
          <Pane at={front} u0={W * 0.6} u1={W * 0.8} v0={1.2} v1={2.4} z={Z} trim={st.trim} shutters={st.shutters} box={st.box} />
          <Pane at={front} u0={W * 0.44} u1={W * 0.56} v0={H + 0.3} v1={H + 0.95} z={Z} trim={st.trim} />
        </g>
      ) : (
        <g>
          <Pane at={front} u0={W * 0.12} u1={W * 0.6} v0={0.7} v1={H - 0.25} z={Z} trim={st.trim} />
          <Pane at={front} u0={W * 0.7} u1={W * 0.86} v0={1.2} v1={H - 0.25} z={Z} trim={st.trim} />
        </g>
      )}
      {!gable && <polyline points={poly([X - s * ov, H + R, Z], [X + s * W, H + R, Z])} fill="none" stroke={edge} strokeWidth={ew * 2.2} />}
    </g>
  );
}

/**
 * A traditional kerbside mailbox: a long tunnel-shaped box (flat sides, arched top) on a wooden post,
 * pointing at the street with its door facing the road, and a red flag that swings up once the house is scanned.
 */
function Mailbox({ s, z, up }) {
  const L = 0.6, Wd = 0.24, Hs = 0.15, top = 1.02; // length (toward the street), width, wall height, base height
  const xc = s * 4.35, xa = xc - s * L / 2, xb = xc + s * L / 2; // xa: the door end, facing the road
  const r = Wd / 2;
  const arch = (xx) => Array.from({ length: 9 }, (_, i) => {
    const a = (Math.PI * i) / 8; // 0 = camera side, π = far side
    return [xx, top + Hs + r * Math.sin(a), z - r * Math.cos(a)];
  });
  const door = arch(xa), back = arch(xb);
  const k = F / depth(top, z);
  const ew = Math.max(0.4, 0.012 * k);
  const endFace = [[xa, top, z - r], ...door, [xa, top, z + r]];
  // the flag pivots on the far side: down it lies along the box, up it stands upright
  const piv = [xc + s * 0.06, top + Hs * 0.6, z + r + 0.015];
  const ang = (up * Math.PI) / 2;
  const tip = [piv[0] + s * Math.cos(ang) * 0.3, piv[1] + Math.sin(ang) * 0.3, piv[2]];
  const mid = [piv[0] + s * Math.cos(ang) * 0.2, piv[1] + Math.sin(ang) * 0.2, piv[2]];
  const [px0, py0] = proj(...piv), [px1, py1] = proj(...tip), [pm0, pm1] = proj(...mid);
  const [gx, gy] = proj(xc, 0, z), [gx2, gy2] = proj(xc, top, z);
  const [hx, hy] = proj(xa, top + Hs * 0.7, z);
  return (
    <g strokeLinejoin="round">
      <ellipse cx={gx} cy={gy} rx={0.35 * k} ry={0.1 * k} fill="#000" opacity="0.1" />
      <line x1={gx} y1={gy} x2={gx2} y2={gy2} stroke="#6d523c" strokeWidth={0.09 * k} strokeLinecap="round" />
      <polygon points={poly([xa + s * 0.05, top - 0.04, z - 0.07], [xb - s * 0.05, top - 0.04, z - 0.07], [xb - s * 0.05, top - 0.04, z + 0.07], [xa + s * 0.05, top - 0.04, z + 0.07])} fill="#5a4636" />
      {/* flag behind the box */}
      <line x1={px0} y1={py0} x2={pm0} y2={pm1} stroke="#d42a3c" strokeWidth={Math.max(1, 0.025 * k)} strokeLinecap="round" />
      <line x1={pm0} y1={pm1} x2={px1} y2={py1} stroke="#d42a3c" strokeWidth={Math.max(2, 0.07 * k)} strokeLinecap="round" />
      {/* side wall facing the camera */}
      <polygon points={poly([xa, top, z - r], [xb, top, z - r], [xb, top + Hs, z - r], [xa, top + Hs, z - r])} fill="#3f3b3a" stroke="#2a2627" strokeWidth={ew} />
      {/* arched top */}
      <polygon points={poly(...door, ...[...back].reverse())} fill="#5b5654" stroke="#2a2627" strokeWidth={ew} />
      <polyline points={poly([xa, top + Hs + r * 0.92, z - r * 0.38], [xb, top + Hs + r * 0.92, z - r * 0.38])} fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth={ew * 1.5} />
      {/* the door, facing the street */}
      <polygon points={poly(...endFace)} fill="#4a4544" stroke="#2a2627" strokeWidth={ew} />
      <circle cx={hx} cy={hy} r={Math.max(0.6, 0.02 * k)} fill="#d9d2ca" />
    </g>
  );
}

/** Where the front of house `h` sits on screen: its outline and bounding box. */
function facade(h, Z, th) {
  const s = h.side, X = s * 7.6, W = 7.5;
  const { H, R } = th.materials ? houseShape(h.i) : { H: 3 + (h.i % 3) * 0.35, R: 2 + (h.i % 2) * 0.5 };
  const pts = [[X, 0, Z], [X + s * W, 0, Z], [X + s * W, H, Z], [X + (s * W) / 2, H + R, Z], [X, H, Z]].map((q) => proj(...q));
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}
/** How far down the facade the eye scan has reached (0 at the roof, 1 at the ground). */
const LASER = [0.02, 0.13]; // scanP window in which the laser travels from the eye to the roof
const sweepAt = (scanP) => clamp((scanP - LASER[1]) / 0.57, 0, 1);

function House({ h, Z, scanP, th, t }) {
  const c = th.house;
  const stroke = c.stroke[h.i % 2];
  const s = h.side, X = s * 7.6, W = 7.5, D = 5.5;
  const { H, R } = th.materials ? houseShape(h.i) : { H: 3 + (h.i % 3) * 0.35, R: 2 + (h.i % 2) * 0.5 };
  const fog = clamp((SPAN - Z) / 12, 0, 1) * clamp((Z - 3.4) / 1.6, 0, 1);
  const tagScale = clamp(11 / Z, 0.4, 1) * pop(clamp((22 - Z) / 8, 0, 1), th.eyeScan ? 0.72 : 0.55, 0.2) * clamp((Z - 9) / 3, 0, 1);
  const [tx, ty] = proj(X + (s * W) / 2, H + R + 0.6, Z);
  const front = [[X, 0, Z], [X + s * W, 0, Z], [X + s * W, H, Z], [X + (s * W) / 2, H + R, Z], [X, H, Z]];
  const lz = Z - 1.6;
  const [lx, ly] = proj(s * 4.6, 3, lz);
  const [bx, by] = proj(s * 4.6, 0, lz);
  const flicker = 0.75 + 0.25 * Math.sin(t * 9 + h.i * 3);
  const sw = (1.4 * F) / Z / 22;
  const sold = SOLD[h.i % 4];
  const scanning = scanP > 0 && scanP < 1;
  // The laser: a line sweeping down the facade while it is scanned.
  const pts = front.map((q) => proj(...q));
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const ly2 = y0 + (y1 - y0) * clamp((scanP - 0.15) / 0.5, 0, 1);
  return (
    <g opacity={fog}>
      {th.materials ? <MaterialBody h={h} X={X} s={s} W={W} D={D} Z={Z} /> : (
        <g>
      <g stroke={stroke} strokeWidth={sw} strokeLinejoin="round" filter={`url(#glow-${th.key})`}>
        <polygon points={poly([X, 0, Z], [X, 0, Z + D], [X, H, Z + D], [X, H, Z])} fill={c.side} />
        <polygon points={poly([X, H, Z], [X, H, Z + D], [X + (s * W) / 2, H + R, Z + D], [X + (s * W) / 2, H + R, Z])} fill={c.roof} />
        <polygon points={poly(...front)} fill={c.wall} />
      </g>
      <polyline points={poly([X + (s * W) / 2, H + R, Z], [X + (s * W) / 2, H + R, Z + D])} fill="none" stroke="#fff" strokeWidth={sw * 0.6} opacity="0.7" />
      <g fill={c.window} opacity={0.9} filter={`url(#glow-${th.key})`}>
        <polygon points={poly([X, 1.1, Z + 0.8], [X, 1.1, Z + 2], [X, 2.3, Z + 2], [X, 2.3, Z + 0.8])} />
        <polygon points={poly([X + s * W * 0.2, 1.1, Z], [X + s * W * 0.42, 1.1, Z], [X + s * W * 0.42, 2.3, Z], [X + s * W * 0.2, 2.3, Z])} />
        <polygon points={poly([X + s * W * 0.58, 1.1, Z], [X + s * W * 0.8, 1.1, Z], [X + s * W * 0.8, 2.3, Z], [X + s * W * 0.58, 2.3, Z])} />
      </g>
      <polygon points={poly([X, 0, Z + 3.1], [X, 0, Z + 4.1], [X, 2.1, Z + 4.1], [X, 2.1, Z + 3.1])} fill={stroke} opacity="0.55" />
        </g>
      )}
      {th.mailboxes && Z > 4 && <Mailbox s={s} z={Z - 0.7} up={clamp((22 - 8 * 0.72 - Z + 0.6) / 1.2, 0, 1)} />}
      {lz > 6 && th.palms && h.i % 2 === 0 && <Palm s={s} z={lz} t={t + h.i} th={th} />}
      {lz > 6 && !th.mailboxes && !(th.palms && h.i % 2 === 0) && (
        <g>
          <line x1={bx} y1={by} x2={lx} y2={ly} stroke="#3a3550" strokeWidth={(0.12 * F) / lz} />
          <circle cx={lx} cy={ly} r={(0.28 * F) / lz} fill={th.lamp} opacity={flicker} filter={`url(#glow-${th.key})`} />
          <ellipse cx={bx} cy={by} rx={(1.4 * F) / lz} ry={(0.35 * F) / lz} fill={th.lamp} opacity={0.18 * flicker} />
        </g>
      )}
      {scanning && th.eyeScan && scanP > LASER[1] && scanP < 0.8 && (() => {
        const k = sweepAt(scanP);
        const y = y0 + (y1 - y0) * k;
        const fade = clamp((0.8 - scanP) / 0.1, 0, 1);
        return (
          <g opacity={fade}>
            <clipPath id={`face-${h.i}`}><polygon points={poly(...front)} /></clipPath>
            <g clipPath={`url(#face-${h.i})`}>
              <rect x={x0} y={y0} width={x1 - x0} height={Math.max(0, y - y0)} fill="url(#eye-sweep)" />
              <line x1={x0} x2={x1} y1={y} y2={y} stroke={th.beam} strokeWidth="2.5" />
            </g>
          </g>
        );
      })()}
      {scanning && !th.eyeScan && (
        <g>
          <polygon points={poly(...front)} fill={th.flash} opacity={bump(scanP, 0.6, 0.14) * 0.6} />
          {th.laser && scanP > 0.15 && scanP < 0.66 && (
            <line x1={x0 - 6} x2={x1 + 6} y1={ly2} y2={ly2} stroke={th.beam} strokeWidth="2.5" filter={`url(#glow-${th.key})`} />
          )}
          {th.hud && (
            <g fill="none" stroke={th.beam} strokeWidth="2" opacity={clamp(scanP * 5, 0, 1)}>
              {[[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]].map(([x, y, dx, dy], i) => (
                <path key={i} d={`M${x - dx * 6} ${y + dy * 14} V${y - dy * 6} H${x + dx * 14}`} />
              ))}
            </g>
          )}
        </g>
      )}
      <g transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)})`}>
        {th.sparkle && scanP > (th.eyeScan ? 0.72 : 0.55) && scanP < 0.95 && <Sparkles p={(scanP - (th.eyeScan ? 0.72 : 0.55)) / 0.23} color={th.sparkleColor ?? th.tag.stroke} />}
        <HoloTag
          price={sold.price} scale={tagScale} th={th}
          extra={th.hud ? [`MATCH ${97 - (h.i % 4) * 3}%`, `$/SQFT ${Math.round(sold.price / sold.sqft)}`] : null}
        />
      </g>
    </g>
  );
}

function FutureChase({ theme, runner }) {
  const t = useClock();
  const th = { ...THEMES[theme], key: theme };
  const cz = (t * 11) % SPAN;
  const houses = CHASE_HOUSES.map((h) => ({ h, Z: ((((h.zw - cz - 2) % SPAN) + SPAN) % SPAN) + 2 })).sort((a, b) => b.Z - a.Z);
  const scanning = houses.find(({ Z }) => Z > 14 && Z < 22);
  const scanP = scanning ? (22 - scanning.Z) / 8 : 0;
  const beamTo = scanning && proj(scanning.h.side * 11.35, 2.4, scanning.Z);
  const [fx, fy] = proj(0, 0, RUNNER_Z);
  const sc = (1.75 * 1.3 * F) / depth(0, RUNNER_Z) / 126; // 1.75 m tall, drawn 30% larger so she reads clearly; the drawing is 126 units
  const phoneAt = scanning && [fx + scanning.h.side * 36 * sc, fy - 118 * sc];
  const g = (n) => `${n}-${theme}`;
  const sun = th.sun;
  return (
    <div className="scene">
      <svg viewBox="0 0 800 460" role="img" aria-label="Seen from behind, a realtor runs down a glowing street and scans each house">
        <defs>
          <linearGradient id={g('sky')} x1="0" y1="0" x2="0" y2="1">
            {th.sky.map((c, i) => <stop key={i} offset={i / (th.sky.length - 1)} stopColor={c} />)}
          </linearGradient>
          <linearGradient id={g('sun')} x1="0" y1="0" x2="0" y2="1">
            {sun.stops.map((c, i) => <stop key={i} offset={i / 2} stopColor={c} />)}
          </linearGradient>
          <mask id={g('stripes')}>
            <rect width="800" height="460" fill="#fff" />
            {sun.stripes && [0, 1, 2, 3, 4, 5, 6].map((i) => {
              const y = th.scrollStripes ? (i * 11 + t * 7) % 77 : i * 11;
              return <rect key={i} y={(140 + y).toFixed(1)} width="800" height={(0.6 + (y / 77) * 7).toFixed(2)} fill="#000" />;
            })}
          </mask>
          <filter id={`glow-${theme}`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation={th.house.glow} result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <filter id={g('rim')} x="-50%" y="-50%" width="200%" height="200%">
            <feMorphology in="SourceAlpha" operator="dilate" radius="1.2" result="d" />
            <feFlood floodColor={th.you.rim} result="f" />
            <feComposite in="f" in2="d" operator="in" result="o" />
            <feGaussianBlur in="o" stdDeviation="2.5" result="bl" />
            <feMerge><feMergeNode in="bl" /><feMergeNode in="o" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <radialGradient id="phone-glow"><stop offset="0" stopColor={th.beam} stopOpacity="0.9" /><stop offset="1" stopColor={th.beam} stopOpacity="0" /></radialGradient>
          <linearGradient id={g('beam')} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor={th.beam} stopOpacity="0.85" /><stop offset="1" stopColor={th.beam} stopOpacity="0.05" /></linearGradient>
          <linearGradient id="eye-sweep" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={th.beam} stopOpacity="0" /><stop offset="1" stopColor={th.beam} stopOpacity="0.38" /></linearGradient>
          <radialGradient id={g('sunglow')}><stop offset="0.45" stopColor={th.sunGlow ?? '#fff'} stopOpacity="0.45" /><stop offset="1" stopColor={th.sunGlow ?? '#fff'} stopOpacity="0" /></radialGradient>
          <radialGradient id={g('halo')}><stop offset="0.5" stopColor="#fff" stopOpacity="0.6" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="800" height="460" fill={`url(#${g('sky')})`} />
        {th.stars && STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={0.35 + 0.35 * Math.sin(t * 2 + i)} />)}
        <g transform={`translate(0 ${SKY_SHIFT.toFixed(1)})`}>
        {sun.halo && <circle cx="400" cy="150" r="150" fill={`url(#${g('halo')})`} />}
        {sun.ring ? (
          <g filter={`url(#glow-${theme})`} fill="none" stroke={sun.stops[0]}>
            <circle cx="400" cy="150" r={sun.r} strokeWidth="3" />
            <circle cx="400" cy="150" r={sun.r - 14} strokeWidth="1" opacity="0.5" strokeDasharray="4 8" transform={`rotate(${t * 20} 400 150)`} />
          </g>
        ) : (
          <circle cx="400" cy="150" r={sun.r} fill={`url(#${g('sun')})`} mask={`url(#${g('stripes')})`} />
        )}
        {th.sunGlow && <circle cx="400" cy="150" r={sun.r + 70} fill={`url(#${g('sunglow')})`} />}
        <path
          d="M0 178 L70 150 L130 166 L210 128 L290 168 L350 160 L400 172 L450 158 L520 134 L600 166 L690 140 L760 160 L800 152 V180 H0 Z"
          fill={th.hills.fill} stroke={th.hills.stroke} strokeWidth="1.5" filter={`url(#glow-${theme})`}
        />
        {th.skyline && (
          <g>
            {SKYLINE.map((b, i) => (
              <g key={i}>
                <rect x={b.x} y={178 - b.h} width={b.w} height={b.h} fill={th.city.fill} />
                {b.lit > 0.4 && <rect x={b.x + 3} y={178 - b.h + 4} width="2" height="2" fill={th.city.win} opacity={0.5 + 0.5 * Math.sin(t * 1.5 + i)} />}
                {b.lit > 0.7 && <rect x={b.x + b.w - 6} y={178 - b.h + 9} width="2" height="2" fill={th.city.win2} opacity="0.8" />}
              </g>
            ))}
          </g>
        )}
        </g>
        <rect y={HY} width="800" height={460 - HY} fill={th.ground} />
        {th.horizon && <line x1="0" x2="800" y1={HY + 0.5} y2={HY + 0.5} stroke={th.horizon} strokeWidth="2" filter={`url(#glow-${theme})`} />}
        <g stroke={th.grid} strokeWidth="1.2" opacity={th.gridOpacity}>
          {Array.from({ length: 22 }, (_, m) => {
            const z = m * 2.5 + 1.3 - (cz % 2.5);
            if (z < 1.3) return null;
            const [, y] = proj(0, 0, z);
            return <line key={`h${m}`} x1="0" x2="800" y1={y} y2={y} opacity={clamp(1.2 - z / 50, 0, 1)} />;
          })}
          {Array.from({ length: 26 }, (_, n) => {
            const x = (n - 13) * 3.2;
            const [ax, ay] = proj(x, 0, 1.3), [bx, by] = proj(x, 0, 120);
            return <line key={`v${n}`} x1={ax} y1={ay} x2={bx} y2={by} />;
          })}
        </g>
        <polygon points={poly([-3.6, 0, 1.2], [3.6, 0, 1.2], [3.6, 0, 200], [-3.6, 0, 200])} fill={th.road} />
        <g stroke={th.edge ?? 'none'} strokeWidth="3" filter={`url(#glow-${theme})`}>
          {[-3.6, 3.6].map((x) => {
            const [ax, ay] = proj(x, 0, 1.2), [bx, by] = proj(x, 0, 200);
            return <line key={x} x1={ax} y1={ay} x2={bx} y2={by} />;
          })}
        </g>
        {Array.from({ length: 12 }, (_, m) => {
          const z = m * 4 + 1.5 - (cz % 4);
          if (z < 1.3) return null;
          return <polygon key={m} points={poly([-0.1, 0, z], [0.1, 0, z], [0.1, 0, z + 1.8], [-0.1, 0, z + 1.8])} fill={th.dash} opacity="0.9" />;
        })}
        {th.streaks && (
          <g stroke={th.streak} strokeLinecap="round" filter={`url(#glow-${theme})`}>
            {STREAKS.map((p, i) => {
              const z = ((((p.z - cz * 1.8) % SPAN) + SPAN) % SPAN) + 1.6;
              const [ax, ay] = proj(p.x, p.y, z), [bx, by] = proj(p.x, p.y, z + 1.6);
              return <line key={i} x1={ax} y1={ay} x2={bx} y2={by} strokeWidth={Math.min(3, 8 / z)} opacity={clamp(1 - z / 30, 0, 0.8)} />;
            })}
          </g>
        )}
        {houses.map(({ h, Z }) => (
          <House key={h.i} h={h} Z={Z} th={th} t={t} scanP={scanning && scanning.h === h ? scanP : 0} />
        ))}
        {scanning && !th.eyeScan && scanP > 0.12 && scanP < 0.75 && (
          <polygon
            points={`${phoneAt[0]},${phoneAt[1]} ${beamTo[0]},${beamTo[1] - 40} ${beamTo[0]},${beamTo[1] + 50}`}
            fill={`url(#${g('beam')})`} opacity={bump(scanP, 0.45, 0.32)}
          />
        )}
        {th.hud && (
          <g style={{ font: '600 11px ui-monospace, Menlo, monospace', letterSpacing: '0.12em' }} fill="#ff9db1">
            <text x="22" y="420">AKIN · COMPS SCAN</text>
            <text x="22" y="436" opacity="0.7">RADIUS 1.0 MI · {String(Math.floor(t * 1.1) % 1000).padStart(3, '0')} HOMES CHECKED</text>
            <circle cx="12" cy="416" r="4" fill="#ff2d55" opacity={0.5 + 0.5 * Math.sin(t * 6)} />
          </g>
        )}
        {scanning && th.eyeScan && runner !== 'none' && scanP > LASER[0] && scanP < LASER[1] + 0.1 && (() => {
          // A short laser bolt from her eye to the roof; the top-down scan starts where it lands.
          const f = facade(scanning.h, scanning.Z, th);
          const eye = [fx + scanning.h.side * 3 * sc, fy - 112 * sc * 0.94];
          const hit = [(f.x0 + f.x1) / 2, f.y0];
          const span = LASER[1] - LASER[0];
          const head = clamp((scanP - LASER[0]) / span, 0, 1);
          const tail = clamp((scanP - LASER[0] - span * 0.45) / span, 0, 1);
          const at = (k) => [eye[0] + (hit[0] - eye[0]) * k, eye[1] + (hit[1] - eye[1]) * k];
          const [h0, h1] = [at(tail), at(head)];
          const impact = clamp((scanP - LASER[1]) / 0.1, 0, 1);
          return (
            <g>
              {tail < 1 && (
                <g strokeLinecap="round">
                  <line x1={h0[0]} y1={h0[1]} x2={h1[0]} y2={h1[1]} stroke={th.beam} strokeWidth="6" opacity="0.25" />
                  <line x1={h0[0]} y1={h0[1]} x2={h1[0]} y2={h1[1]} stroke={th.beam} strokeWidth="2.4" />
                  <line x1={h0[0]} y1={h0[1]} x2={h1[0]} y2={h1[1]} stroke="#fff" strokeWidth="0.9" />
                  {head < 1 && <circle cx={h1[0]} cy={h1[1]} r="2.6" fill="#fff" />}
                </g>
              )}
              {head > 0 && head < 1 && <circle cx={eye[0]} cy={eye[1]} r={4 * sc} fill={th.beam} opacity="0.7" />}
              {impact > 0 && impact < 1 && (
                <g opacity={1 - impact}>
                  <circle cx={hit[0]} cy={hit[1]} r={3 + 14 * impact} fill="none" stroke={th.beam} strokeWidth="2" />
                  <circle cx={hit[0]} cy={hit[1]} r={4 * (1 - impact) + 1} fill="#fff" />
                  <line x1={hit[0] - 22 * impact} x2={hit[0] + 22 * impact} y1={hit[1]} y2={hit[1]} stroke={th.beam} strokeWidth="2" />
                </g>
              )}
            </g>
          );
        })()}
        {runner !== 'none' && <ellipse cx={fx} cy={fy} rx={30 * sc} ry={9 * sc} fill={th.you.rim} opacity="0.3" />}
        {runner !== 'none' && <g transform={`translate(${fx.toFixed(1)} ${fy.toFixed(1)}) scale(${sc.toFixed(3)} ${(sc * 0.94).toFixed(3)})`} filter={`url(#${g('rim')})`}>
          {runner
            ? <Runner t={t} variant={runner} scan={th.eyeScan ? 0 : scanning && scanP > 0.1 && scanP < 0.8 ? scanning.h.side : 0} look={scanning && scanP < 0.8 ? scanning.h.side : 0} c={th.you} />
            : <RealtorBack t={t} scan={scanning && scanP > 0.1 && scanP < 0.8 ? scanning.h.side : 0} {...th.you} />}
        </g>}
      </svg>
    </div>
  );
}

export const NeonChase = () => <FutureChase theme="neon" />;
/** The landing scene in Akin's colours; `runner` picks the character design (a, b or c). */
export const BrandChase = ({ runner = 'sil' }) => <FutureChase theme="brand" runner={runner} />;
export const HoloChase = () => <FutureChase theme="holo" />;
export const CyberChase = () => <FutureChase theme="cyber" />;
