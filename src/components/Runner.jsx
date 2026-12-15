/*
 * The realtor seen from behind, running. One skeleton (hips, knees, feet, shoulders, elbows, hands,
 * head, ponytail) is posed from the clock; three looks draw over it:
 *   a: Pro, realistic proportions, blazer, swinging ponytail
 *   b: Sleek, smooth futuristic figure, white helmet with a red visor
 *   c: Friendly, rounded, big head, bun, bouncy stride
 * Feet at (0, 0), about 126 units tall. `scan` raises the left (-1) or right (1) hand with a phone.
 */

const STRIDES_PER_S = 3.9;
const lerp = (a, b, k) => a + (b - a) * k;
const pt = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

const BUILD = {
  a: { hipY: 60, legLen: 60, shY: 100, sw: 15, hw: 6.5, headY: 113, headR: 11.5, bob: 5, leg: 9.5, arm: 7.5 },
  b: { hipY: 62, legLen: 62, shY: 101, sw: 15, hw: 6.5, headY: 114, headR: 12, bob: 5, leg: 8, arm: 6.5 },
  ed: { hipY: 60, legLen: 60, shY: 100, sw: 15, hw: 6.5, headY: 113, headR: 11.5, bob: 5, leg: 9.5, arm: 7.5 },
  sil: { hipY: 60, legLen: 60, shY: 100, sw: 15, hw: 6.5, headY: 113, headR: 11.5, bob: 5, leg: 9.5, arm: 7.5 },
  poly: { hipY: 60, legLen: 60, shY: 100, sw: 15, hw: 6.5, headY: 113, headR: 12, bob: 5, leg: 10, arm: 8 },
  c: { hipY: 38, legLen: 38, shY: 72, sw: 17, hw: 8, headY: 100, headR: 22, bob: 8, leg: 11, arm: 8.5 },
};

function pose(t, scan, B) {
  const ph = t * STRIDES_PER_S * 2 * Math.PI;
  const s1 = Math.sin(ph);
  // Every curve here is smooth (no corners), so the stride never snaps: feet ease off and onto the
  // ground, and the body rises and falls in a gentle wave.
  const bob = -(Math.cos(ph) ** 2) * B.bob;
  const sway = s1 * 2.2;
  const legs = [-1, 1].map((s) => {
    const raw = Math.max(0, s < 0 ? s1 : -s1);
    const lift = raw * raw * (3 - 2 * raw);
    const hip = [s * B.hw + sway, -B.hipY];
    const knee = [s * (B.hw + 1.5) + sway * 0.5, -B.hipY + B.legLen * 0.5 - lift * B.legLen * 0.16];
    const foot = [s * (B.hw + 0.5), -lift * B.legLen * 0.5];
    return { s, lift, hip, knee, foot };
  });
  const arms = [-1, 1].map((s) => {
    const a = s < 0 ? -s1 : s1; // forward when the same-side leg is back
    const sh = [s * B.sw + sway * 0.6, -B.shY + 2];
    if (scan === s) return { s, a: 0, raised: true, sh, el: [s * (B.sw + 9), -B.shY - 10], ha: [s * (B.sw + 14), -B.shY - 30] };
    const k = (a + 1) / 2;
    const el = [s * (B.sw + 4.5 - k * 1.5), -B.shY + 27 - a * 4];
    const ha = [s * lerp(B.sw + 3, B.sw - 5, k), lerp(-B.shY + 42, -B.shY + 15, k)];
    return { s, a, raised: false, sh, el, ha };
  });
  return { bob, sway, tilt: s1 * 4, tail: Math.sin(ph + 0.9) * 22, legs, arms };
}

const limb = (a, b, c, color, w) => (
  <path d={`M${pt(a)} L${pt(b)} L${pt(c)}`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
);

function Phone({ at, glow }) {
  return (
    <g transform={`translate(${pt(at)})`}>
      <circle r="15" fill={glow} opacity="0.35" />
      <rect x="-5.5" y="-10" width="11" height="17" rx="2.5" fill="#1d1a1c" />
      <rect x="-4" y="-8.5" width="8" height="12" rx="1" fill={glow} opacity="0.9" />
    </g>
  );
}

/* ---------- Shared helpers for the newer looks ---------- */
const P2 = (pts) => pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
/** A limb segment as a quad that narrows from width `wa` at `a` to `wb` at `b`; `half` -1/1 gives one side only. */
function taper(a, b, wa, wb, half = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const A = (k, w) => [a[0] + nx * w * k, a[1] + ny * w * k], Bq = (k, w) => [b[0] + nx * w * k, b[1] + ny * w * k];
  if (half === 0) return [A(0.5, wa), Bq(0.5, wb), Bq(-0.5, wb), A(-0.5, wa)];
  return half > 0 ? [A(0.5, wa), Bq(0.5, wb), b, a] : [a, b, Bq(-0.5, wb), A(-0.5, wa)];
}

/** Editorial: tailored and shaded, like a magazine illustration. */
function Editorial({ P, B, c, look, mono = false, hat, unisex = false }) {
  const { hipY, shY, sw, headY, headR } = B;
  const skin = c.skin ?? '#e0a27c';
  const shoe = mono ? c.suit : '#f4f1ee', sole = mono ? c.suit : '#c9c2ba';
  const head = [P.sway * 0.4 + look * 2.5, -headY];
  const leg = (l) => (
    <g key={l.s}>
      <polygon points={P2(taper(l.hip, l.knee, 12, 9.5))} fill={c.pants} />
      <polygon points={P2(taper(l.knee, l.foot, 9.5, 7))} fill={c.pants} />
      <polygon points={P2(taper(l.hip, l.knee, 12, 9.5, -l.s))} fill="#000" opacity="0.18" />
      <polygon points={P2(taper(l.knee, l.foot, 9.5, 7, -l.s))} fill="#000" opacity="0.18" />
      <circle cx={l.knee[0]} cy={l.knee[1]} r="4.8" fill={c.pants} />
      {(() => {
        // One shoe that turns smoothly from flat on the ground to sole-up as the foot lifts.
        const k = Math.min(1, l.lift / 0.6);
        return (
          <g>
            <ellipse cx={l.foot[0]} cy={l.foot[1] - lerp(1.5, 1, k)} rx={lerp(6.2, 5.5, k)} ry={lerp(3.2, 6.5, k)} fill={shoe} />
            {!mono && <ellipse cx={l.foot[0]} cy={l.foot[1] + 1.5} rx="5" ry={lerp(1.2, 3, k)} fill={sole} />}
          </g>
        );
      })()}
    </g>
  );
  const arm = (a) => (
    <g key={a.s}>
      <polygon points={P2(taper(a.sh, a.el, 9, 7.5))} fill={c.suit} />
      <polygon points={P2(taper(a.el, a.ha, 7.5, 6.5))} fill={c.suit} />
      <polygon points={P2(taper(a.sh, a.el, 9, 7.5, -a.s))} fill="#000" opacity="0.15" />
      <circle cx={a.el[0]} cy={a.el[1]} r="3.8" fill={c.suit} />
      <circle cx={lerp(a.el[0], a.ha[0], 0.88)} cy={lerp(a.el[1], a.ha[1], 0.88)} r="3.4" fill={mono ? c.suit : '#fff'} />
      <circle cx={a.ha[0]} cy={a.ha[1]} r="3.6" fill={skin} />
    </g>
  );
  const behind = P.arms.filter((a) => a.a > 0.15), front = P.arms.filter((a) => a.a <= 0.15);
  return (
    <g>
      <defs>
        <linearGradient id="ed-suit" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c.suitD} /><stop offset="0.35" stopColor={c.suit} /><stop offset="0.7" stopColor={c.suit} /><stop offset="1" stopColor={c.suitD} />
        </linearGradient>
        <linearGradient id="ed-hair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a3a26" /><stop offset="1" stopColor={c.hair} />
        </linearGradient>
      </defs>
      {[...P.legs].sort((a, b) => a.lift - b.lift).map(leg)}
      <path d={`M${-B.hw - 6 + P.sway} ${-hipY - 4} h${2 * B.hw + 12} l1 8 q-${B.hw + 7} 5 -${2 * B.hw + 14} 0 z`} fill={c.pants} />
      {behind.map(arm)}
      <g transform={`rotate(${P.tilt.toFixed(2)} 0 ${-hipY})`}>
        <path d={`M${-sw - 3} ${-shY + 5} Q${-sw} ${-shY - 3} -4 ${-shY - 2} L4 ${-shY - 2} Q${sw} ${-shY - 3} ${sw + 3} ${-shY + 5} ${unisex ? `L15 ${-hipY - 6} L14 ${-hipY + 8} Q0 ${-hipY + 10} -14 ${-hipY + 8} L-15 ${-hipY - 6} Z` : `L12 ${-hipY - 10} Q15 ${-hipY} 14 ${-hipY + 8} Q0 ${-hipY + 11} -14 ${-hipY + 8} Q-15 ${-hipY} -12 ${-hipY - 10} Z`}`} fill="url(#ed-suit)" />
        <path d={`M0 ${-shY + 2} V${-hipY + 9}`} stroke={c.suitD} strokeWidth="1.3" />
        <path d={`M-12 ${-hipY - 9} Q0 ${-hipY - 5} 12 ${-hipY - 9}`} fill="none" stroke={c.suitD} strokeWidth="1.2" opacity="0.7" />
        {!mono && <path d={`M-6 ${-shY - 1} Q0 ${-shY + 3} 6 ${-shY - 1}`} fill="none" stroke="#fff" strokeWidth="2.2" />}
      </g>
      <rect x={head[0] - 3.5} y={-shY - 9} width="7" height="9" fill={skin} />
      <ellipse cx={head[0] - headR + 0.5} cy={head[1] + 2} rx="2.6" ry="3.2" fill={skin} />
      <ellipse cx={head[0] + headR - 0.5} cy={head[1] + 2} rx="2.6" ry="3.2" fill={skin} />
      <circle cx={head[0]} cy={head[1]} r={headR} fill={mono ? c.hair : 'url(#ed-hair)'} />
      {!mono && [-6, -2, 2, 6].map((dx) => (
        <path key={dx} d={`M${head[0] + dx * 0.4} ${head[1] - headR + 1} Q${head[0] + dx} ${head[1]} ${head[0] + dx * 0.5} ${head[1] + headR - 3}`} fill="none" stroke="#7a5238" strokeWidth="0.9" opacity="0.6" />
      ))}
      {hat && (() => {
        // A baseball cap seen from behind and above: the visor peeks out past the crown, six panels
        // meet at the button, and the strap closes the opening at the back.
        const [hx, hy, r] = [head[0], head[1], headR];
        const dark = '#9e1b2c', mid = '#bd2235';
        const crown = `M${hx - r - 1.2} ${hy + 2.6} C${hx - r - 1.8} ${hy - r - 4.5} ${hx + r + 1.8} ${hy - r - 4.5} ${hx + r + 1.2} ${hy + 2.6} Q${hx + r * 0.6} ${hy + 4} ${hx + 3.8} ${hy + 3.6} Q${hx} ${hy - 2.6} ${hx - 3.8} ${hy + 3.6} Q${hx - r * 0.6} ${hy + 4} ${hx - r - 1.2} ${hy + 2.6} Z`;
        const top = [hx, hy - r - 1.4];
        return (
          <g>
            <path d={`M${hx - r + 1} ${hy - r + 2.5} Q${hx} ${hy - r - 12} ${hx + r - 1} ${hy - r + 2.5} Q${hx} ${hy - r - 4} ${hx - r + 1} ${hy - r + 2.5} Z`} fill={dark} />
            <path d={crown} fill={hat} />
            <path d={`M${hx - r - 1.2} ${hy + 2.6} C${hx - r - 1.8} ${hy - r - 4.5} ${hx - 2} ${hy - r - 3.6} ${top[0]} ${top[1]} Q${hx - 5.5} ${hy - 3} ${hx - 3.8} ${hy + 3.6} Q${hx - r * 0.6} ${hy + 4} ${hx - r - 1.2} ${hy + 2.6} Z`} fill={mid} opacity="0.55" />
            <path d={`M${top[0]} ${top[1]} Q${hx - 6.5} ${hy - 4} ${hx - r + 0.5} ${hy + 3} M${top[0]} ${top[1]} Q${hx + 6.5} ${hy - 4} ${hx + r - 0.5} ${hy + 3} M${top[0]} ${top[1]} L${hx} ${hy - 1.6}`} fill="none" stroke={dark} strokeWidth="0.7" opacity="0.7" />
            <path d={`M${hx - r - 1.1} ${hy + 2.4} Q${hx - r * 0.6} ${hy + 3.8} ${hx - 3.8} ${hy + 3.4} M${hx + 3.8} ${hy + 3.4} Q${hx + r * 0.6} ${hy + 3.8} ${hx + r + 1.1} ${hy + 2.4}`} fill="none" stroke={dark} strokeWidth="1.1" />
            <path d={`M${hx - 3.4} ${hy + 2.2} Q${hx} ${hy + 1.2} ${hx + 3.4} ${hy + 2.2}`} fill="none" stroke={dark} strokeWidth="1.5" strokeLinecap="round" />
            <rect x={hx + 0.4} y={hy + 0.9} width="2" height="1.5" rx="0.4" fill="#e7e2dc" />
            <circle cx={top[0]} cy={top[1]} r="1.3" fill={dark} />
            <path d={`M${hx + 2} ${hy - r - 1.5} Q${hx + 7} ${hy - r + 0.5} ${hx + 8.5} ${hy - 3}`} fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity="0.35" />
          </g>
        );
      })()}
      {!unisex && <g transform={`rotate(${P.tail.toFixed(1)} ${head[0]} ${head[1] - 3})`}>
        <path d={`M${head[0] - 4.5} ${head[1] - 3} C${head[0] - 9} ${head[1] + 10} ${head[0] - 3} ${head[1] + 22} ${head[0] + 1} ${head[1] + 30} C${head[0] + 6} ${head[1] + 20} ${head[0] + 7} ${head[1] + 8} ${head[0] + 4.5} ${head[1] - 3} Z`} fill={mono ? c.hair : 'url(#ed-hair)'} />
        {!mono && <path d={`M${head[0]} ${head[1]} Q${head[0] - 2} ${head[1] + 14} ${head[0] + 1} ${head[1] + 26}`} fill="none" stroke="#7a5238" strokeWidth="0.9" opacity="0.7" />}
        <rect x={head[0] - 4.5} y={head[1] - 3.5} width="9" height="3.5" rx="1.5" fill={c.suit} />
      </g>}
      {front.map(arm)}
    </g>
  );
}

/** Low-poly: every part a few flat facets, lit from the right. */
function LowPoly({ P, B, c, look }) {
  const { hipY, shY, sw, headY, headR } = B;
  const head = [P.sway * 0.4 + look * 2.5, -headY];
  const shade = { suit: ['#e8475a', '#c42537', '#9c1a2b'], pants: ['#3d4163', '#2c2f45', '#1e2032'], hair: ['#5a3a26', '#3a2418', '#25170f'], skin: ['#eab28f', '#d39470'] };
  const seg = (a, b, wa, wb, tone) => (
    <g>
      <polygon points={P2(taper(a, b, wa, wb, 1))} fill={tone[0]} />
      <polygon points={P2(taper(a, b, wa, wb, -1))} fill={tone[2]} />
    </g>
  );
  const leg = (l) => (
    <g key={l.s}>
      {seg(l.hip, l.knee, 12, 9, shade.pants)}
      {seg(l.knee, l.foot, 9, 7, shade.pants)}
      <polygon points={P2([[l.foot[0] - 6, l.foot[1] - 1], [l.foot[0], l.foot[1] - 6], [l.foot[0] + 6, l.foot[1] - 1], [l.foot[0] + 4, l.foot[1] + 1.5], [l.foot[0] - 4, l.foot[1] + 1.5]])} fill={l.lift > 0.25 ? '#d9d2ca' : '#f4f1ee'} />
    </g>
  );
  const arm = (a) => (
    <g key={a.s}>
      {seg(a.sh, a.el, 9, 7.5, shade.suit)}
      {seg(a.el, a.ha, 7.5, 6, shade.suit)}
      <polygon points={P2([[a.ha[0] - 3.5, a.ha[1] - 1], [a.ha[0], a.ha[1] - 4], [a.ha[0] + 3.5, a.ha[1] - 1], [a.ha[0], a.ha[1] + 3.5]])} fill={shade.skin[0]} />
    </g>
  );
  const behind = P.arms.filter((a) => a.a > 0.15), front = P.arms.filter((a) => a.a <= 0.15);
  const T = (pts, fill) => <polygon points={P2(pts)} fill={fill} />;
  const L = -sw - 3, R = sw + 3, sy = -shY + 3, wy = -hipY - 8, hy = -hipY + 8;
  const hx = head[0], hy0 = head[1], r = headR;
  return (
    <g>
      {[...P.legs].sort((a, b) => a.lift - b.lift).map(leg)}
      {T([[-B.hw - 6 + P.sway, -hipY - 4], [B.hw + 6 + P.sway, -hipY - 4], [B.hw + 7 + P.sway, -hipY + 5], [-B.hw - 7 + P.sway, -hipY + 5]], shade.pants[1])}
      {behind.map(arm)}
      <g transform={`rotate(${P.tilt.toFixed(2)} 0 ${-hipY})`}>
        {T([[L, sy], [0, sy - 4], [0, wy]], shade.suit[2])}
        {T([[0, sy - 4], [R, sy], [0, wy]], shade.suit[0])}
        {T([[L, sy], [0, wy], [-11, wy]], shade.suit[1])}
        {T([[R, sy], [11, wy], [0, wy]], shade.suit[1])}
        {T([[-11, wy], [0, wy], [0, hy + 2], [-13, hy]], shade.suit[2])}
        {T([[0, wy], [11, wy], [13, hy], [0, hy + 2]], shade.suit[1])}
      </g>
      {T([[hx - 3.5, -shY - 9], [hx + 3.5, -shY - 9], [hx + 3, -shY + 1], [hx - 3, -shY + 1]], shade.skin[1])}
      {T([[hx - r, hy0 + 1], [hx - r - 2.5, hy0 + 3], [hx - r, hy0 + 5]], shade.skin[1])}
      {T([[hx + r, hy0 + 1], [hx + r + 2.5, hy0 + 3], [hx + r, hy0 + 5]], shade.skin[0])}
      {T([[hx, hy0 - r], [hx + r * 0.87, hy0 - r / 2], [hx, hy0]], shade.hair[0])}
      {T([[hx + r * 0.87, hy0 - r / 2], [hx + r * 0.87, hy0 + r / 2], [hx, hy0]], shade.hair[1])}
      {T([[hx + r * 0.87, hy0 + r / 2], [hx, hy0 + r], [hx, hy0]], shade.hair[2])}
      {T([[hx, hy0 + r], [hx - r * 0.87, hy0 + r / 2], [hx, hy0]], shade.hair[2])}
      {T([[hx - r * 0.87, hy0 + r / 2], [hx - r * 0.87, hy0 - r / 2], [hx, hy0]], shade.hair[1])}
      {T([[hx - r * 0.87, hy0 - r / 2], [hx, hy0 - r], [hx, hy0]], shade.hair[0])}
      <g transform={`rotate(${P.tail.toFixed(1)} ${hx} ${hy0 - 2})`}>
        {T([[hx - 4.5, hy0 - 2], [hx, hy0 + 12], [hx + 4.5, hy0 - 2]], shade.hair[0])}
        {T([[hx - 4.5, hy0 - 2], [hx - 2, hy0 + 26], [hx, hy0 + 12]], shade.hair[1])}
        {T([[hx + 4.5, hy0 - 2], [hx, hy0 + 12], [hx - 2, hy0 + 26]], shade.hair[2])}
        {T([[hx - 4.5, hy0 - 3.5], [hx + 4.5, hy0 - 3.5], [hx + 4.5, hy0], [hx - 4.5, hy0]], shade.suit[0])}
      </g>
      {front.map(arm)}
    </g>
  );
}

export default function Runner({ t, scan = 0, look = 0, variant = 'a', c }) {
  const B = BUILD[variant] ?? BUILD.a;
  const P = pose(t, scan, B);
  if (variant === 'ed') return <g transform={`translate(0 ${P.bob.toFixed(2)})`}><Editorial P={P} B={B} c={c} look={look} /></g>;
  if (variant === 'poly') return <g transform={`translate(0 ${P.bob.toFixed(2)})`}><LowPoly P={P} B={B} c={c} look={look} /></g>;
  if (variant === 'sil') {
    // Dark silhouette: the tailored figure in one charcoal, outlined by the scene's light rim.
    const ink = '#2b2628';
    return <g transform={`translate(0 ${P.bob.toFixed(2)})`}><Editorial P={P} B={B} look={look} mono unisex hat={c.hat ?? '#d42a3c'} c={{ ...c, suit: ink, suitD: ink, pants: ink, hair: ink, skin: ink }} /></g>;
  }
  const { hipY, shY, sw, headY, headR } = B;
  const skin = c.skin ?? '#e0a27c';
  const behind = P.arms.filter((a) => !a.raised && a.a > 0.15);
  const front = P.arms.filter((a) => a.raised || a.a <= 0.15);

  const shoe = (l) => {
    const big = variant === 'c' ? 1.35 : 1;
    return l.lift > 0.25
      ? <ellipse key={`s${l.s}`} cx={l.foot[0]} cy={l.foot[1] - 1} rx={6 * big} ry={6 * big} fill={c.sole} />
      : <ellipse key={`s${l.s}`} cx={l.foot[0]} cy={l.foot[1] - 2.5} rx={6.5 * big} ry={4 * big} fill={c.shoe ?? (variant === 'b' ? c.suitD : '#f4f1ee')} stroke="#1d1a1c" strokeWidth="1.2" />;
  };
  const legsDrawn = [...P.legs].sort((a, b) => a.lift - b.lift).map((l) => (
    <g key={l.s}>
      {limb(l.hip, l.knee, l.foot, c.pants, B.leg)}
      {shoe(l)}
    </g>
  ));
  const armDrawn = (a) => (
    <g key={a.s}>
      {limb(a.sh, a.el, a.ha, variant === 'b' ? c.pants : c.suitD, B.arm)}
      {variant === 'b' && <circle cx={a.el[0]} cy={a.el[1]} r="3" fill={c.suit} />}
      <circle cx={a.ha[0]} cy={a.ha[1]} r={variant === 'c' ? 5 : 4} fill={variant === 'b' ? c.suit : skin} />
      {a.raised && <Phone at={[a.ha[0], a.ha[1] - 9]} glow={c.glow ?? '#ffffff'} />}
    </g>
  );

  // Torso: shoulders to a fitted waist, a short flare at the hem.
  const torso = variant === 'c'
    ? `M${-sw - 3} ${-shY + 4} Q0 ${-shY - 4} ${sw + 3} ${-shY + 4} L${sw + 1} ${-hipY + 6} Q0 ${-hipY + 10} ${-sw - 1} ${-hipY + 6} Z`
    : `M${-sw - 2} ${-shY + 3} Q0 ${-shY - 3} ${sw + 2} ${-shY + 3} L${11} ${-hipY - 8} L${13} ${-hipY + 7} Q0 ${-hipY + 10} ${-13} ${-hipY + 7} L${-11} ${-hipY - 8} Z`;

  const head = [P.sway * 0.4 + look * 2.5, -headY]; // `look` turns her head toward the house she is scanning
  return (
    <g transform={`translate(0 ${P.bob.toFixed(2)})`}>
      {legsDrawn}
      <rect x={-B.hw - 5 + P.sway} y={-hipY - 2} width={2 * B.hw + 10} height="12" rx="5" fill={c.pants} />
      {behind.map(armDrawn)}
      <g transform={`rotate(${P.tilt.toFixed(2)} 0 ${-hipY})`}>
        <path d={torso} fill={c.suit} />
        {variant === 'a' && <path d={`M0 ${-shY + 4} V${-hipY + 8} M-12 ${-hipY - 6} Q0 ${-hipY - 3} 12 ${-hipY - 6}`} fill="none" stroke={c.suitD} strokeWidth="1.5" />}
        {variant === 'b' && <path d={`M${-sw} ${-shY + 6} L0 ${-shY + 22} L${sw} ${-shY + 6}`} fill="none" stroke={c.rimLine ?? '#fff'} strokeWidth="2" opacity="0.85" />}
        {variant === 'c' && <rect x="-4" y={-hipY - 2} width="8" height="6" rx="2" fill={c.suitD} />}
      </g>
      <rect x={head[0] - 3.5} y={-shY - (variant === 'c' ? 6 : 9)} width="7" height="10" fill={variant === 'b' ? c.pants : skin} />
      {variant === 'a' && (
        <g>
          <circle cx={head[0] - headR + 0.5} cy={head[1] + 2} r="2.8" fill={skin} />
          <circle cx={head[0] + headR - 0.5} cy={head[1] + 2} r="2.8" fill={skin} />
          <circle cx={head[0]} cy={head[1]} r={headR} fill={c.hair} />
          <g transform={`rotate(${P.tail.toFixed(1)} ${head[0]} ${head[1] - 4})`}>
            <path d={`M${head[0] - 4} ${head[1] - 4} Q${head[0] - 7} ${head[1] + 14} ${head[0]} ${head[1] + 26} Q${head[0] + 7} ${head[1] + 14} ${head[0] + 4} ${head[1] - 4} Z`} fill={c.hair} />
            <rect x={head[0] - 4} y={head[1] - 3} width="8" height="3.5" rx="1.5" fill={c.suit} />
          </g>
          <path d={`M${head[0] - 7} ${head[1] - 6} Q${head[0]} ${head[1] - 12} ${head[0] + 6} ${head[1] - 7}`} fill="none" stroke="#fff" strokeWidth="1.5" opacity="0.25" strokeLinecap="round" />
        </g>
      )}
      {variant === 'b' && (
        <g>
          <circle cx={head[0]} cy={head[1]} r={headR} fill="#fdfbf9" stroke="#1d1a1c" strokeWidth="1" />
          <path d={`M${head[0] - headR + 1} ${head[1] + 1} Q${head[0]} ${head[1] + 6} ${head[0] + headR - 1} ${head[1] + 1}`} fill="none" stroke={c.suit} strokeWidth="3.5" strokeLinecap="round" />
          <path d={`M${head[0] - 5} ${head[1] - 7} Q${head[0]} ${head[1] - 10} ${head[0] + 5} ${head[1] - 7}`} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {variant === 'c' && (
        <g>
          <circle cx={head[0] - headR + 1} cy={head[1] + 4} r="4.5" fill={skin} />
          <circle cx={head[0] + headR - 1} cy={head[1] + 4} r="4.5" fill={skin} />
          <circle cx={head[0]} cy={head[1]} r={headR} fill={c.hair} />
          <circle cx={head[0] + P.tail * 0.12} cy={head[1] - headR - 5} r="10" fill={c.hair} />
          <rect x={head[0] - 6 + P.tail * 0.1} y={head[1] - headR - 1} width="12" height="4" rx="2" fill={c.suit} />
          <path d={`M${head[0] - 12} ${head[1] - 9} Q${head[0]} ${head[1] - 18} ${head[0] + 10} ${head[1] - 11}`} fill="none" stroke="#fff" strokeWidth="2.5" opacity="0.25" strokeLinecap="round" />
        </g>
      )}
      {front.map(armDrawn)}
    </g>
  );
}
