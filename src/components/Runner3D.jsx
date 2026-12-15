/*
 * The runner as a small 3D skeleton with a real run cycle, so the scene's own camera gives true
 * perspective and size: thighs swing forward and back, knees fold and heels kick up behind, arms
 * pump with bent elbows, the hips and shoulders twist against each other, and the body leans in.
 * All lengths are metres; x is to her right, y up, z ahead.
 */

const D2R = Math.PI / 180;
const CYCLES_PER_S = 1.55; // one cycle is two strides: about 186 steps a minute
const TAU = Math.PI * 2;
const wrap = (a) => ((a % TAU) + TAU) % TAU;
/** A smooth bump: 1 at phase `c`, easing to 0 at `half` away (cos² window), 0 beyond. */
const bump = (ph, c, half) => {
  let d = wrap(ph - c);
  if (d > Math.PI) d -= TAU;
  if (Math.abs(d) >= half) return 0;
  const k = Math.cos((d / half) * (Math.PI / 2));
  return k * k;
};
/** Smooth minimum, so the supporting foot hands over without a hitch. */
const smin = (a, b, k) => -k * Math.log(Math.exp(-a / k) + Math.exp(-b / k));
const add = (p, d, len) => [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len];
const norm = (v) => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** A direction tilted `deg` from straight down toward ahead (negative: toward behind). */
const down = (deg, x = 0) => norm([x, -Math.cos(deg * D2R), Math.sin(deg * D2R)]);

const L = { thigh: 0.44, shank: 0.43, foot: 0.2, torso: 0.5, upper: 0.28, fore: 0.26, hipW: 0.095, shW: 0.19 };

/** The joints at time `t`, in metres, with the supporting foot on the ground. */
export function runnerPose(t) {
  const ph = t * CYCLES_PER_S * TAU;
  const yawHip = 7 * Math.cos(ph) * D2R, yawSh = -10 * Math.cos(ph) * D2R;
  const legs = [-1, 1].map((s) => {
    const p = s < 0 ? ph : ph + Math.PI;
    const hipF = 10 + 32 * Math.cos(p); // thigh: forward (+) and back (-)
    const knee = 14 + 98 * bump(p, 1.35 * Math.PI, 0.55 * Math.PI) + 16 * bump(p, 0.15 * Math.PI, 0.3 * Math.PI);
    const toeDown = 8 + 28 * bump(p, 1.25 * Math.PI, 0.6 * Math.PI);
    const hip = [s * L.hipW, 0, -s * L.hipW * Math.sin(yawHip)];
    const kn = add(hip, down(hipF, -s * 0.03), L.thigh);
    const shankA = hipF - knee;
    const an = add(kn, down(shankA, -s * 0.03), L.shank);
    const fa = (shankA + 90 - toeDown) * D2R;
    const footDir = [0, -Math.cos(fa), Math.sin(fa)];
    return { s, hip, kn, an, toe: add(an, footDir, L.foot), heel: add(an, footDir, -0.05) };
  });
  // lift the body so the lower foot rests on the road, plus a little float in the air between steps
  const low = (l) => Math.min(l.an[1] - 0.07, l.toe[1], l.heel[1]);
  const lift = -smin(low(legs[0]), low(legs[1]), 0.035) + 0.025 * bump(ph, 0.65 * Math.PI, 0.3 * Math.PI) + 0.025 * bump(ph, 1.65 * Math.PI, 0.3 * Math.PI);
  const up = (p) => [p[0], p[1] + lift, p[2]];
  for (const l of legs) for (const k of ['hip', 'kn', 'an', 'toe', 'heel']) l[k] = up(l[k]);
  const lean = 9 * D2R;
  const pelvis = up([0, 0, 0]);
  const shC = add(pelvis, [0, Math.cos(lean), Math.sin(lean)], L.torso);
  const arms = [-1, 1].map((s) => {
    const p = s < 0 ? ph + Math.PI : ph; // each arm swings with the opposite leg
    const swing = 4 + 30 * Math.cos(p);
    const elbowBend = 88 + 14 * Math.cos(p);
    const sh = [shC[0] + s * L.shW, shC[1], shC[2] + s * L.shW * Math.sin(yawSh)];
    const el = add(sh, down(swing, s * 0.34), L.upper);
    const ha = add(el, down(swing + elbowBend, -s * 0.22), L.fore);
    return { s, sh, el, ha };
  });
  const neck = add(shC, [0, 0.995, 0.07], 0.09);
  const head = add(neck, [0, 1, 0.05], 0.12);
  return { legs, arms, pelvis, shC, neck, head };
}

/**
 * Draws the pose. `P(point)` maps a body point to the picture; `k(point)` gives pixels per metre
 * there. `ink` is the figure's colour, `hat` the cap's. A soft halo and a white edge keep her
 * readable against the dark road.
 */
export function RunnerFigure({ pose, P, k, ink = '#2b2628', hat = '#d42a3c', edge = '#fff' }) {
  const segs = [];
  const seg = (a, b, w, key) => segs.push({ a, b, w, key, z: (a[2] + b[2]) / 2 });
  for (const l of pose.legs) {
    seg(l.hip, l.kn, 0.15, `t${l.s}`);
    seg(l.kn, l.an, 0.105, `s${l.s}`);
    seg(l.heel, l.toe, 0.1, `f${l.s}`);
  }
  for (const a of pose.arms) {
    seg(a.sh, a.el, 0.095, `u${a.s}`);
    seg(a.el, a.ha, 0.08, `a${a.s}`);
  }
  seg(pose.shC, pose.neck, 0.09, 'n');
  const torso = { torso: true, z: (pose.pelvis[2] + pose.shC[2]) / 2, key: 'torso' };
  const order = [...segs, torso].sort((x, y) => y.z - x.z); // farthest first
  // the torso: shoulders, a waist, then hips, so the back reads as a body rather than a box
  const { pelvis, shC } = pose;
  const mid = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
  const w = mid(pelvis, shC, 0.45);
  const shL = mid(pose.arms[0].sh, shC, 0.12), shR = mid(pose.arms[1].sh, shC, 0.12);
  const torsoPts = [shL, shR, [w[0] + 0.115, w[1], w[2]], [pelvis[0] + 0.135, pelvis[1] - 0.03, pelvis[2]], [pelvis[0] - 0.135, pelvis[1] - 0.03, pelvis[2]], [w[0] - 0.115, w[1], w[2]]].map((q) => P(q).map((n) => n.toFixed(1)).join(',')).join(' ');
  const kt = k(pose.shC);
  const [hx, hy] = P(pose.head), hr = 0.115 * k(pose.head);

  const draw = (color, extra, opacity) => (
    <g opacity={opacity} stroke={color} fill={color} strokeLinecap="round" strokeLinejoin="round">
      {order.map((s) => {
        if (s.torso) return <polygon key={s.key} points={torsoPts} strokeWidth={0.07 * kt + 2 * extra} />;
        const [ax, ay] = P(s.a), [bx, by] = P(s.b);
        const w = s.w * k([(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, s.z]);
        return <line key={s.key} x1={ax.toFixed(1)} y1={ay.toFixed(1)} x2={bx.toFixed(1)} y2={by.toFixed(1)} strokeWidth={(w + 2 * extra).toFixed(2)} />;
      })}
      <circle cx={hx} cy={hy} r={hr + extra} stroke="none" />
      <g transform={`translate(${hx.toFixed(1)} ${hy.toFixed(1)}) scale(${(hr / 11.5).toFixed(3)})`}>
        <Cap fill={color} solid stroke={extra ? (2 * extra * 11.5) / hr : 0} />
      </g>
    </g>
  );
  return (
    <g>
      {draw(edge, 2.2, 0.16)}
      {draw(edge, 1, 1)}
      {draw(ink, 0, 1)}
      <g transform={`translate(${hx.toFixed(1)} ${hy.toFixed(1)}) scale(${(hr / 11.5).toFixed(3)})`}><Cap hat={hat} /></g>
    </g>
  );
}

/**
 * A baseball cap seen from behind and above, drawn for a head of radius 11.5 at (0, 0): the visor
 * peeks past the crown, panels meet at the button, and a strap closes the opening at the back.
 * `solid` draws only its outline shape (for the edge passes).
 */
function Cap({ hat = '#d42a3c', solid, fill, stroke = 0 }) {
  const r = 11.5;
  const visor = `M${-r + 1} ${-r + 2.5} Q0 ${-r - 12} ${r - 1} ${-r + 2.5} Q0 ${-r - 4} ${-r + 1} ${-r + 2.5} Z`;
  const crown = `M${-r - 1.2} 2.6 C${-r - 1.8} ${-r - 4.5} ${r + 1.8} ${-r - 4.5} ${r + 1.2} 2.6 Q${r * 0.6} 4 3.8 3.6 Q0 -2.6 -3.8 3.6 Q${-r * 0.6} 4 ${-r - 1.2} 2.6 Z`;
  if (solid) return <g fill={fill} stroke={stroke ? fill : 'none'} strokeWidth={stroke}><path d={visor} /><path d={crown} /></g>;
  const dark = '#9e1b2c';
  const top = [0, -r - 1.4];
  return (
    <g stroke="none">
      <path d={visor} fill={dark} />
      <path d={crown} fill={hat} />
      <path d={`M${-r - 1.2} 2.6 C${-r - 1.8} ${-r - 4.5} -2 ${-r - 3.6} ${top[0]} ${top[1]} Q-5.5 -3 -3.8 3.6 Q${-r * 0.6} 4 ${-r - 1.2} 2.6 Z`} fill="#bd2235" opacity="0.55" />
      <path d={`M${top[0]} ${top[1]} Q-6.5 -4 ${-r + 0.5} 3 M${top[0]} ${top[1]} Q6.5 -4 ${r - 0.5} 3 M${top[0]} ${top[1]} L0 -1.6`} fill="none" stroke={dark} strokeWidth="0.9" opacity="0.7" />
      <path d="M-3.4 2.2 Q0 1.2 3.4 2.2" fill="none" stroke={dark} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx={top[0]} cy={top[1]} r="1.5" fill={dark} />
      <path d={`M2 ${-r - 1.5} Q7 ${-r + 0.5} 8.5 -3`} fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.35" />
    </g>
  );
}
