import { sampleProperties } from '../data/sampleProperties.js';

/* Small helpers shared by the landing scenes; kept free of styles so a worker can load them. */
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
