/** Canvas2D textured triangles: a mesh deformed on the CPU, drawn one affine-mapped triangle at a time. */

import type { Pt } from '../core/animate-core';

/** Draws the triangle `s` of `img` (image px) onto `d` (current transform), slightly enlarged to hide seams. */
export function drawTri(ctx: CanvasRenderingContext2D, img: CanvasImageSource, s: Pt[], d: Pt[]): void {
  const [s0, s1, s2] = s;
  const det = s0.x * (s1.y - s2.y) + s1.x * (s2.y - s0.y) + s2.x * (s0.y - s1.y);
  if (Math.abs(det) < 1e-9) return;
  // affine map with M·s_i = d_i
  const solve = (v0: number, v1: number, v2: number) => [
    (v0 * (s1.y - s2.y) + v1 * (s2.y - s0.y) + v2 * (s0.y - s1.y)) / det,
    (v0 * (s2.x - s1.x) + v1 * (s0.x - s2.x) + v2 * (s1.x - s0.x)) / det,
    (v0 * (s1.x * s2.y - s2.x * s1.y) + v1 * (s2.x * s0.y - s0.x * s2.y) + v2 * (s0.x * s1.y - s1.x * s0.y)) / det,
  ];
  const [a, c, e] = solve(d[0].x, d[1].x, d[2].x);
  const [b, dd, f] = solve(d[0].y, d[1].y, d[2].y);
  const cx = (d[0].x + d[1].x + d[2].x) / 3, cy = (d[0].y + d[1].y + d[2].y) / 3;
  ctx.save();
  ctx.beginPath();
  d.forEach((p, k) => {
    const len = Math.hypot(p.x - cx, p.y - cy) || 1;
    const x = p.x + ((p.x - cx) / len) * 0.6, y = p.y + ((p.y - cy) / len) * 0.6;
    if (k) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, dd, e, f);
  // only the triangle's own patch of the image (+2 px): drawing the whole image under each triangle's clip costs the
  // whole image per triangle, which is what dropped the kiosk to ~25 fps with a few hundred triangles
  const iw = (img as { width: number }).width, ih = (img as { height: number }).height;
  const sx = Math.max(0, Math.floor(Math.min(s0.x, s1.x, s2.x)) - 2), sy = Math.max(0, Math.floor(Math.min(s0.y, s1.y, s2.y)) - 2);
  const sw = Math.min(iw, Math.ceil(Math.max(s0.x, s1.x, s2.x)) + 2) - sx, sh = Math.min(ih, Math.ceil(Math.max(s0.y, s1.y, s2.y)) + 2) - sy;
  if (sw > 0 && sh > 0) ctx.drawImage(img, sx, sy, sw, sh, sx, sy, sw, sh);
  ctx.restore();
}
