import { bot, type Game, type Order } from '../../packages/sim/game.ts'
import { chapters, clamp } from '../../packages/sim/content.ts'
import { placement } from './field'
import type { Ink } from './ink'

// Decide once at pen-down. A new threat can't change the sketch mid-stroke.
export class Rival {
  order?: Order
  start = 0
  progress = 0
  step(game: Game, level: number) {
    if (!this.order) {
      this.order = bot(game, level)
      this.start = game.tick
    }
    const elapsed = game.tick - this.start + 1
    const duration = chapters[level].delay
    this.progress = clamp((elapsed + 4) / (duration - 14))
    // Leave the finished drawing on the field until a slot opens.
    if (elapsed >= duration && game.submit(this.order)) {
      this.order = undefined
      this.progress = 0
    }
  }
}

// Fit the complete animal once per frame so early lines never move as new
// ones appear. Pen lifts use the time gaps in the original paths.
export const rivalSize = (w: number, h: number) => Math.min(w * 0.65, h * 0.3)
export function rivalInk(ink: Ink, progress: number, lane: number, w: number, h: number, reduced = false) {
  if (progress <= 0) return []
  const time = ink.at(-1)!.at(-1)!.t * progress
  const size = rivalSize(w, h)
  const bottom = placement(ink).bottom * 256
  const lines: Ink = []
  for (const line of ink) {
    const start = line[0].t,
      end = line.at(-1)!.t
    if (time < start) break
    const part = time >= end ? 1 : (time - start) / (end - start)
    // Ease into each stroke and slow down just before the pen lifts.
    const eased = reduced ? part : part - (0.55 * Math.sin(2 * Math.PI * part)) / (2 * Math.PI)
    const count = part === 1 ? line.length : Math.max(1, Math.ceil(line.length * eased))
    if (count)
      lines.push(
        line.slice(0, count).map((p) => ({
          ...p,
          x: 128 + ((p.x - 128) * size) / w,
          y: 128 * lane + ((p.y - bottom) * size) / h,
        })),
      )
  }
  return lines
}
