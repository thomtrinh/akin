import { useEffect, useRef } from 'react';
import { Backdrop, frame } from './suburbArt.jsx';
import { createPainter } from './svgCanvas.js';

/*
 * The landing scene: seen from up behind her, a realtor runs down a suburban street. Each house she
 * passes gets a laser from her eyes, a top-down scan, and its sold price. The drawing is in
 * suburbArt.jsx.
 *
 * Built to be smooth on any screen:
 *  - everything that never moves (sky, sun, lawn, road) is an SVG drawn once;
 *  - the moving street and runner are painted onto a canvas by a worker thread, so the page's own
 *    thread stays free and a slow phone still gets every frame it can draw;
 *  - the price tags have their own small canvas, so the faded sky corners never dim them.
 * Where a browser can't hand a canvas to a worker, the page paints it itself.
 */
export default function SuburbChase({ runner = 'sil' }) {
  const tagsRef = useRef(null);
  useEffect(() => {
    const tags = tagsRef.current;
    // made here rather than in JSX: a canvas handed to a worker can't be taken back, so each run of
    // this effect gets a fresh one
    const main = document.createElement('canvas');
    main.setAttribute('role', 'img');
    main.setAttribute('aria-label', 'Seen from behind, a realtor runs down a suburban street and scans each house for its sold price');
    tags.before(main);
    const tagsCtx = tags.getContext('2d');
    const paintTags = createPainter();
    const font = getComputedStyle(document.documentElement).getPropertyValue('--font').trim() || 'sans-serif';

    let worker = null, mainCtx = null, paintMain = null, busy = false, pending = null;
    if (main.transferControlToOffscreen && typeof Worker !== 'undefined') {
      try {
        worker = new Worker(new URL('./suburbWorker.js', import.meta.url), { type: 'module' });
        const off = main.transferControlToOffscreen();
        worker.postMessage({ canvas: off, runner }, [off]);
        worker.onmessage = () => {
          busy = false;
          if (pending !== null) { const t = pending; pending = null; send(t); }
        };
      } catch { worker = null; }
    }
    if (!worker) { mainCtx = main.getContext('2d'); paintMain = createPainter(); }
    // a slow worker gets the newest time, never a queue of old frames
    const send = (t) => { if (busy) { pending = t; return; } busy = true; worker.postMessage({ t }); };

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(tags.clientWidth * dpr), h = Math.round(tags.clientHeight * dpr);
      if (!w || !h) return;
      if (tags.width !== w || tags.height !== h) { tags.width = w; tags.height = h; }
      if (worker) worker.postMessage({ size: [w, h] });
      else if (main.width !== w || main.height !== h) { main.width = w; main.height = h; }
    };
    const ro = new ResizeObserver(fit);
    ro.observe(tags);
    fit();

    let id;
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.max(0, now - t0) / 1000;
      const f = frame(t, runner);
      if (worker) send(t); else paintMain(mainCtx, f.main, 800, 460);
      paintTags(tagsCtx, f.tags, 800, 460, font);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(id); ro.disconnect(); if (worker) worker.terminate(); main.remove(); };
  }, [runner]);
  return (
    <div className="scene scene--stack">
      <Backdrop />
      <canvas ref={tagsRef} className="scene__tags" aria-hidden="true" />
    </div>
  );
}
