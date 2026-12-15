/*
 * Paints the suburb scene's moving picture off the main thread: the page hands this worker its
 * canvas, then sends the clock each frame; the worker answers when the frame is painted.
 */
import './workerShim.js';
import { frame } from './suburbArt.jsx';
import { createPainter } from './svgCanvas.js';

const paint = createPainter();
let ctx = null;

self.onmessage = ({ data }) => {
  if (data.canvas) { ctx = data.canvas.getContext('2d'); }
  if (data.size && ctx) { ctx.canvas.width = data.size[0]; ctx.canvas.height = data.size[1]; }
  if (data.t !== undefined && ctx) {
    paint(ctx, frame(data.t).main, 800, 460);
    self.postMessage('done');
  }
};
