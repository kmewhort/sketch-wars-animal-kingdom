import type { Pt } from '../core/animate-core'
import { clamp } from '../../../packages/sim/content.ts'

// Playback rates for the movement families. Large animals shift weight
// slowly, small ones take quick strides. These never change simulation speed.
const rates: Record<string, number> = {
  Mouse: 1.84,
  Squirrel: 1.55,
  Mongoose: 1.46,
  Rabbit: 1.35,
  Cat: 1.24,
  Dog: 1.28,
  Raccoon: 1.12,
  Porcupine: 1.04,
  Monkey: 1.3,
  Pig: 1.08,
  Sheep: 0.96,
  Tiger: 1.06,
  Lion: 1,
  Deer: 1.18,
  Zebra: 1.12,
  Horse: 1.08,
  Kangaroo: 0.87,
  Panda: 0.76,
  Bear: 0.82,
  Camel: 0.72,
  Cow: 0.78,
  Giraffe: 0.68,
  Rhino: 0.74,
  Crocodile: 0.88,
  Elephant: 0.57,
  Turtle: 0.5,
  Frog: 1.15,
  Snake: 1.22,
  Bat: 0.68,
  Butterfly: 0.42,
  Mosquito: 1.32,
  Duck: 1.12,
  Swan: 0.72,
  Owl: 0.8,
  Eagle: 0.66,
  Parrot: 1.36,
  Flamingo: 0.76,
  Fish: 1.32,
  Shark: 0.84,
  Dolphin: 1.08,
  Whale: 0.52,
  Octopus: 0.9,
}
export const rate = (name: string) => rates[name] ?? 1
const steps: Record<string, number> = { Spider: 2.9, Ant: 3.7, Crab: 2.25, Lobster: 1.95, Scorpion: 2.4 }
const tau = 2 * Math.PI
const distance = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

// Find open strokes reaching out of the body. Pair adjacent legs in opposite
// phases, swapping the phase on the far side (alternating tetrapods).
export function walkingLegs(name: string, lines: Pt[][]) {
  const spider = name === 'Spider',
    lateral = spider || name === 'Lobster'
  const score = (p: Pt) => (lateral ? Math.abs(p.x - 128) : p.y - 128)
  const legs = lines
    .flatMap((line) => {
      const a = line[0],
        b = line.at(-1)!
      const [hip, toe] = score(a) < score(b) ? [a, b] : [b, a]
      if (
        score(toe) < (spider ? 48 : 24) ||
        score(toe) - score(hip) < 12 ||
        distance(hip, toe) > 116 ||
        (!lateral && hip.y < 108) ||
        (lateral && (hip.x - 128) * (toe.x - 128) < 0)
      )
        return []
      return [
        {
          hip,
          toe,
          line,
          side: spider ? Math.sign(toe.x - 128) : name === 'Lobster' ? Math.sign(toe.y - 128) : 0,
        },
      ]
    })
    .sort((a, b) => (spider ? a.toe.y - b.toe.y : a.toe.x - b.toe.x))
  const counts = new Map<number, number>()
  return legs.map((leg) => {
    const i = counts.get(leg.side) ?? 0
    counts.set(leg.side, i + 1)
    return { ...leg, phase: (i + Number(leg.side < 0)) % 2 }
  })
}

// Bind once, with identical weights for ink and nearby fill vertices.
export function gait(name: string, lines: Pt[][], points: Pt[]) {
  const hz = steps[name]
  if (hz) {
    const legs = walkingLegs(name, lines)
    const torso = new Set(lines.filter((line) => !legs.some((leg) => leg.line === line)).flat())
    const samples = legs.map((l) => ({
      ...l,
      line: l.line.filter((_, i) => i % Math.ceil(l.line.length / 64) === 0 || i === l.line.length - 1),
    }))
    const weights = points.map((p) => {
      if (legs.length >= 2 && torso.has(p)) return { weight: 0, phase: 0 }
      let best = 15,
        weight = 0,
        phase = 0
      for (const l of samples)
        for (const q of l.line) {
          const d = distance(p, q)
          if (d >= best) continue
          best = d
          weight = clamp((distance(q, l.hip) / distance(l.toe, l.hip) - 0.18) / 0.82) * (1 - d / 15)
          phase = l.phase
        }
      // A single continuous outline has no separate leg strokes.
      if (legs.length < 2) {
        weight = clamp((Math.abs(p.x - 128) - 53) / 43)
        phase = (Math.floor(p.y / 42) + Number(p.x < 128)) % 2
      }
      return { weight, phase }
    })
    return (p: Pt, i: number, t: number) => {
      const { weight: w, phase } = weights[i]
      if (!w) return p
      const a = t * tau * hz + phase * Math.PI
      // Plant on the backward stroke, then bend and lift on the return.
      const lift = Math.max(0, Math.sin(a))
      return { x: p.x - Math.cos(a) * w * 15, y: p.y - lift * w * 14 - 4 * w * (1 - w) * lift * 8 }
    }
  }
  if (name === 'Snail')
    return (p: Pt, _: number, t: number) => {
      const foot = clamp((p.y - 170) / 36)
      return { x: p.x + foot * 4 * Math.sin(t * tau * 1.3 - p.x / 22), y: p.y }
    }
  if (name === 'Penguin')
    return (p: Pt, _: number, t: number) => {
      const a = t * tau * 1.65
      return {
        x: p.x + Math.sin(a) * (220 - p.y) * 0.09,
        y: p.y - 8 * Math.abs(Math.sin(a)) - Math.max(0, (p.x - 128) * Math.sin(a)) * 0.12,
      }
    }
  return undefined
}

// A small eye on the face is a stronger orientation cue than high antennae.
export function beeFacing(lines: Pt[][]) {
  const eye = lines.find(
    (l) =>
      l.length >= 5 &&
      distance(l[0], l.at(-1)!) < 6 &&
      Math.abs(l[0].x - 128) > 22 &&
      l[0].y > 105 &&
      l.every((q) => distance(q, l[0]) < 23),
  )
  return eye && eye[0].x < 128 ? -1 : 1
}
export function beePose(p: Pt, face: number, t: number, turn: number) {
  // Yaw around the thorax, banking above the target before lowering the abdomen.
  const yaw = Math.PI * turn,
    bank = Math.sin(yaw)
  const wing = clamp((121 - p.y) / 69),
    beat = Math.sin(t * tau * 6)
  const x = (p.x - 128) * face
  const y = p.y - 145 + wing * (19 * beat + 9)
  const tilt = 0.19 * turn + 0.28 * bank
  // Retain the width of the abdomen as it passes through the end-on view.
  const facing = Math.cos(yaw)
  const u = x * Math.sign(facing) * Math.hypot(facing, 0.56 * bank) - bank * y * 0.12
  return {
    x: 128 + face * (u * Math.cos(tilt) - y * Math.sin(tilt)),
    y: 145 + u * Math.sin(tilt) + y * Math.cos(tilt) - 25 * bank - 6 * Math.sin(t * tau * 1.7) * (1 - turn),
  }
}
