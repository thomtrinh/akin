/*
 * The realtor seen from behind, running. One skeleton (hips, knees, feet, shoulders, elbows, hands,
 * head, ponytail) is posed from the clock; three looks draw over it:
 *   a: Pro, realistic proportions, blazer, swinging ponytail
 *   b: Sleek, smooth futuristic figure, white helmet with a red visor
 *   c: Friendly, rounded, big head, bun, bouncy stride
 * Feet at (0, 0), about 126 units tall. `scan` raises the left (-1) or right (1) hand with a phone.
 */

const STRIDES_PER_S = 3.3;
const lerp = (a, b, k) => a + (b - a) * k;
const pt = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;

const BUILD = {
  a: { hipY: 60, legLen: 60, shY: 100, sw: 15, hw: 6.5, headY: 113, headR: 11.5, bob: 5, leg: 9.5, arm: 7.5 },
  b: { hipY: 62, legLen: 62, shY: 101, sw: 15, hw: 6.5, headY: 114, headR: 12, bob: 5, leg: 8, arm: 6.5 },
  c: { hipY: 38, legLen: 38, shY: 72, sw: 17, hw: 8, headY: 100, headR: 22, bob: 8, leg: 11, arm: 8.5 },
};

function pose(t, scan, B) {
  const ph = t * STRIDES_PER_S * 2 * Math.PI;
  const s1 = Math.sin(ph);
  const bob = -Math.abs(Math.cos(ph)) * B.bob;
  const sway = s1 * 2.2;
  const legs = [-1, 1].map((s) => {
    const lift = Math.max(0, s < 0 ? s1 : -s1);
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

export default function Runner({ t, scan = 0, look = 0, variant = 'a', c }) {
  const B = BUILD[variant] ?? BUILD.a;
  const P = pose(t, scan, B);
  const { hipY, shY, sw, headY, headR } = B;
  const skin = c.skin ?? '#e0a27c';
  const behind = P.arms.filter((a) => !a.raised && a.a > 0.15);
  const front = P.arms.filter((a) => a.raised || a.a <= 0.15);

  const shoe = (l) => {
    const big = variant === 'c' ? 1.35 : 1;
    return l.lift > 0.25
      ? <ellipse key={`s${l.s}`} cx={l.foot[0]} cy={l.foot[1] - 1} rx={6 * big} ry={6 * big} fill={c.sole} />
      : <ellipse key={`s${l.s}`} cx={l.foot[0]} cy={l.foot[1] - 2.5} rx={6.5 * big} ry={4 * big} fill={variant === 'b' ? c.suitD : '#f4f1ee'} stroke="#1d1a1c" strokeWidth="1.2" />;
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
