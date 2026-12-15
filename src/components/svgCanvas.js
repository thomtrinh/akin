/*
 * Draws a tree of SVG-style JSX elements (polygon, path, line, circle, rect, text, groups with
 * opacity, transforms and clip paths, linear gradients) straight onto a 2D canvas.
 *
 * The landing scene describes its moving picture in JSX, but re-rendering hundreds of SVG elements
 * through React every frame costs several milliseconds; drawing the same description onto a canvas
 * skips React, the DOM, style and layout, so each frame is a fraction of the work.
 */

const num = (v, d = 0) => (v === undefined || v === null ? d : +v);

const hexA = (hex, a) => {
  if (a >= 1 || !hex.startsWith('#')) return hex;
  const n = hex.length === 4 ? hex.slice(1).split('').map((c) => c + c).join('') : hex.slice(1);
  return `rgba(${parseInt(n.slice(0, 2), 16)},${parseInt(n.slice(2, 4), 16)},${parseInt(n.slice(4, 6), 16)},${a})`;
};

const nums = (s) => String(s).trim().split(/[\s,]+/).map(Number);

/** A shape's outline and box, in the element's own units. */
function shape(type, p) {
  switch (type) {
    case 'polygon':
    case 'polyline': {
      const n = nums(p.points);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < n.length; i += 2) {
        if (n[i] < x0) x0 = n[i]; if (n[i] > x1) x1 = n[i];
        if (n[i + 1] < y0) y0 = n[i + 1]; if (n[i + 1] > y1) y1 = n[i + 1];
      }
      return { path: new Path2D(`M${p.points}${type === 'polygon' ? 'Z' : ''}`), box: [x0, y0, x1 - x0, y1 - y0] };
    }
    case 'path': return { path: new Path2D(p.d), box: null };
    case 'line': {
      const path = new Path2D();
      path.moveTo(num(p.x1), num(p.y1)); path.lineTo(num(p.x2), num(p.y2));
      return { path, box: null };
    }
    case 'circle': case 'ellipse': {
      const rx = num(p.rx ?? p.r), ry = num(p.ry ?? p.r);
      if (rx <= 0 || ry <= 0) return null;
      const path = new Path2D();
      path.ellipse(num(p.cx), num(p.cy), rx, ry, 0, 0, Math.PI * 2);
      return { path, box: [num(p.cx) - rx, num(p.cy) - ry, 2 * rx, 2 * ry] };
    }
    case 'rect': {
      const x = num(p.x), y = num(p.y), w = num(p.width), h = num(p.height);
      if (w <= 0 || h <= 0) return null;
      const path = new Path2D();
      if (p.rx) path.roundRect(x, y, w, h, num(p.rx)); else path.rect(x, y, w, h);
      return { path, box: [x, y, w, h] };
    }
    default: return null;
  }
}

function applyTransform(ctx, tr) {
  const re = /(translate|scale)\(([^)]*)\)/g;
  let m;
  while ((m = re.exec(tr))) {
    const a = nums(m[2]);
    if (m[1] === 'translate') ctx.translate(a[0], a[1] ?? 0);
    else ctx.scale(a[0], a[1] ?? a[0]);
  }
}

export function createPainter() {
  const grads = new Map(); // id → stops, from <linearGradient> seen in the tree
  const clips = new Map(); // id → clip children
  const pool = []; // spare canvases for groups drawn with opacity

  const paint = (ctx, style, box, value) => {
    if (typeof value !== 'string' || !value.startsWith('url(')) return value;
    const g = grads.get(value.slice(5, -1));
    if (!g || !box) return 'transparent';
    const [x, y, w, h] = box;
    const lg = ctx.createLinearGradient(x + g.x1 * w, y + g.y1 * h, x + g.x2 * w, y + g.y2 * h);
    for (const s of g.stops) lg.addColorStop(s.offset, hexA(s.color, s.opacity));
    return lg;
  };

  function draw(ctx, el, st) {
    if (el === null || el === undefined || el === false || el === true) return;
    if (Array.isArray(el)) { for (const c of el) draw(ctx, c, st); return; }
    if (typeof el !== 'object') return;
    let { type } = el;
    const p = el.props || {};
    if (typeof type === 'function') { draw(ctx, type(p), st); return; }
    if (typeof type === 'symbol' || type === undefined) { draw(ctx, p.children, st); return; } // fragments
    if (type === 'defs') { collectDefs(p.children); return; }
    if (type === 'linearGradient' || type === 'radialGradient') { collectDefs(el); return; }
    if (type === 'clipPath') { clips.set(p.id, p.children); return; }

    // inherited presentation
    const s = {
      fill: p.fill ?? st.fill,
      stroke: p.stroke ?? st.stroke,
      strokeWidth: p.strokeWidth ?? st.strokeWidth,
      cap: p.strokeLinecap ?? st.cap,
      join: p.strokeLinejoin ?? st.join,
      font: st.font,
    };
    const op = p.opacity === undefined ? 1 : +p.opacity;
    if (op <= 0) return;

    if (type === 'g' || type === 'svg') {
      const kids = p.children;
      const many = Array.isArray(kids) && kids.filter(Boolean).length > 1;
      const target = op < 1 && many ? layer(ctx) : ctx;
      target.save();
      if (target !== ctx) target.setTransform(ctx.getTransform());
      else if (op < 1) target.globalAlpha *= op;
      if (p.transform) applyTransform(target, p.transform);
      if (p.clipPath) {
        const kidsC = clips.get(p.clipPath.slice(5, -1));
        const clip = new Path2D();
        const add = (c) => {
          if (!c) return;
          if (Array.isArray(c)) return c.forEach(add);
          const sh = shape(c.type, c.props);
          if (sh) clip.addPath(sh.path);
        };
        add(kidsC);
        target.clip(clip);
      }
      draw(target, kids, s);
      target.restore();
      if (target !== ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha *= op;
        ctx.drawImage(target.canvas, 0, 0);
        ctx.restore();
        release(target);
      }
      return;
    }

    if (type === 'text') {
      ctx.save();
      if (op < 1) ctx.globalAlpha *= op;
      ctx.fillStyle = s.fill ?? '#000';
      ctx.font = ((p.style && p.style.font) || '12px var(--font)').replace('var(--font)', s.font || 'sans-serif');
      ctx.textAlign = p.textAnchor === 'middle' ? 'center' : p.textAnchor === 'end' ? 'right' : 'left';
      const text = Array.isArray(p.children) ? p.children.join('') : String(p.children ?? '');
      ctx.fillText(text, num(p.x), num(p.y));
      ctx.restore();
      return;
    }

    const sh = shape(type, p);
    if (!sh) return;
    const alpha = ctx.globalAlpha;
    if (op < 1) ctx.globalAlpha = alpha * op;
    const fill = type === 'line' ? 'none' : s.fill ?? '#000';
    if (fill !== 'none') { ctx.fillStyle = paint(ctx, s, sh.box, fill); ctx.fill(sh.path); }
    if (s.stroke && s.stroke !== 'none') {
      const w = num(s.strokeWidth, 1);
      if (w > 0) {
        ctx.strokeStyle = paint(ctx, s, sh.box, s.stroke);
        ctx.lineWidth = w;
        ctx.lineCap = s.cap || 'butt';
        ctx.lineJoin = s.join || 'miter';
        ctx.stroke(sh.path);
      }
    }
    ctx.globalAlpha = alpha;
  }

  function collectDefs(kids) {
    const list = Array.isArray(kids) ? kids.flat(Infinity) : [kids];
    for (const d of list) {
      if (!d || typeof d !== 'object') continue;
      const p = d.props;
      if (d.type === 'linearGradient') {
        const stops = [];
        const sl = Array.isArray(p.children) ? p.children.flat(Infinity) : [p.children];
        for (const c of sl) if (c && c.props) stops.push({ offset: num(c.props.offset), color: c.props.stopColor, opacity: num(c.props.stopOpacity, 1) });
        grads.set(p.id, { x1: num(p.x1, 0), y1: num(p.y1, 0), x2: num(p.x2, 1), y2: num(p.y2, 0), stops });
      }
    }
  }

  function layer(ctx) {
    let c = pool.pop();
    if (!c) c = (typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas')).getContext('2d');
    if (c.canvas.width !== ctx.canvas.width || c.canvas.height !== ctx.canvas.height) {
      c.canvas.width = ctx.canvas.width; c.canvas.height = ctx.canvas.height;
    } else {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    }
    return c;
  }
  const release = (c) => pool.push(c);

  /** Clear the canvas and draw `tree` onto it, with the picture's `w × h` units filling the canvas. */
  return function render(ctx, tree, w, h, font) {
    const cv = ctx.canvas;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0);
    ctx.globalAlpha = 1;
    draw(ctx, tree, { fill: '#000', stroke: null, strokeWidth: 1, font });
  };
}
