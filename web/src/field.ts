import { GAP } from '../../packages/sim/game.ts'
import { clamp } from '../../packages/sim/content.ts'
import { fit, type Ink } from './ink'

// Store field coordinates as fractions of the player's half. Convert to a
// square with uniform scale before the sketch reaches recognition or replay.
export function fieldSketch(ink: Ink, width: number, height: number) {
  const scale = Math.max(width, height)
  return fit(
    ink.map((line) => line.map((p) => ({ ...p, x: (p.x * width) / scale, y: (p.y * height) / scale }))),
    202,
  )
}
export function placement(ink: Ink) {
  let left = 256,
    right = 0,
    top = 256,
    bottom = 0
  for (const line of ink)
    for (const { x, y } of line) {
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  return {
    x: (left + right) / 512,
    top: top / 256,
    bottom: bottom / 256,
    width: (right - left) / 256,
    lane: Math.round(clamp(bottom / 256) * 2 * GAP) / GAP,
  }
}

// A rotation changes the aspect of a player's half. Keep ink proportional
// around its original bottom center, including when restoring history with undo.
export function reframe(ink: Ink, oldAspect: number, newAspect: number) {
  if (!ink.length || oldAspect === newAspect) return ink
  const { x, bottom } = placement(ink)
  const cx = x * 256,
    cy = bottom * 256
  // Preserve size relative to the short edge unless an edge would clip.
  const sx = Math.max(oldAspect, 1) / Math.max(newAspect, 1)
  const sy = (sx * newAspect) / oldAspect
  let k = 1
  for (const line of ink)
    for (const p of line) {
      const dx = Math.abs(p.x - cx) * sx,
        dy = Math.abs(p.y - cy) * sy
      if (dx) k = Math.min(k, Math.min(cx, 256 - cx) / dx)
      if (dy) k = Math.min(k, cy / dy)
    }
  return ink.map((line) =>
    line.map((p) => ({ ...p, x: cx + (p.x - cx) * sx * k, y: cy + (p.y - cy) * sy * k })),
  )
}
