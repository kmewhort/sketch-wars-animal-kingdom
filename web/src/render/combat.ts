import { roster, clamp } from '../../../packages/sim/content.ts'
import { GAP, WIDTH, SETTLE, type Actor } from '../../../packages/sim/game.ts'
import type { Pt } from '../core/animate-core'
import type { Sprite } from './art'

// Span of the longest dimension in field units. Compress real-world scale
// enough that a stinger and a whale can both be read on a phone.
const profiles = {
  Ant: [112, 'bite'],
  Mosquito: [113, 'sting'],
  Bee: [118, 'sting'],
  Butterfly: [124, 'wing'],
  Spider: [121, 'web'],
  Snail: [122, 'bash'],
  Mouse: [126, 'bite'],
  Scorpion: [130, 'sting'],
  Frog: [134, 'tongue'],
  Bat: [138, 'echo'],
  Squirrel: [136, 'throw'],
  Crab: [138, 'pinch'],
  Lobster: [144, 'pinch'],
  Fish: [139, 'tail'],
  Rabbit: [146, 'kick'],
  Parrot: [146, 'peck'],
  Duck: [148, 'peck'],
  Cat: [152, 'swipe'],
  Mongoose: [151, 'bite'],
  Owl: [153, 'dive'],
  Turtle: [157, 'bash'],
  Porcupine: [156, 'bash'],
  Raccoon: [158, 'swipe'],
  Penguin: [161, 'bash'],
  Monkey: [162, 'throw'],
  Dog: [166, 'bite'],
  Snake: [166, 'bite'],
  Swan: [171, 'wing'],
  Eagle: [175, 'dive'],
  Sheep: [177, 'bash'],
  Pig: [178, 'bash'],
  Flamingo: [181, 'kick'],
  Kangaroo: [190, 'kick'],
  Octopus: [189, 'ink'],
  Deer: [193, 'bash'],
  Dolphin: [195, 'dive'],
  Panda: [196, 'swipe'],
  Lion: [202, 'bite'],
  Tiger: [204, 'swipe'],
  Zebra: [207, 'kick'],
  Bear: [213, 'swipe'],
  Horse: [213, 'kick'],
  Cow: [212, 'bash'],
  Camel: [214, 'kick'],
  Crocodile: [218, 'bite'],
  Shark: [225, 'bite'],
  Rhino: [229, 'bash'],
  Giraffe: [235, 'swing'],
  Elephant: [244, 'bash'],
  Whale: [258, 'tail'],
} as const
export type Move = (typeof profiles)[keyof typeof profiles][1]
export const forms = roster.map((s) => {
  const [size, move] = profiles[s.name as keyof typeof profiles]
  return { size, move }
})
export type View = { w: number; h: number }
export function pos(a: Pick<Actor, 'x' | 'y'>, view?: View) {
  if (view) return { x: (view.w * a.x) / WIDTH, y: (view.h * a.y) / (2 * GAP) }
  return { x: 80 + (a.x / WIDTH) * 840, y: 323 + (a.y / GAP) * 166 }
}
const smooth = (n: number) => {
  const t = clamp(n)
  return t * t * (3 - 2 * t)
}
export function motion(a: Actor, tick: number, reduced: boolean) {
  const age = tick - a.strike
  const hit = tick - a.hit
  // Seven simulation ticks of anticipation, a brief hold, then follow-through.
  const wind = a.wind ? (7 - a.wind) / 7 : 0
  const load = Math.sin(Math.PI * clamp((wind + 0.08) / 0.84)) * (a.wind ? 1 : 0)
  const thrust = a.wind ? smooth((wind - 0.56) / 0.44) : 1 - smooth((age - 1) / 8)
  const recoil = smooth(hit / 2) * (1 - smooth((hit - 2) / 7))
  return {
    move: forms[a.species].move,
    turn:
      !reduced && roster[a.species].name === 'Bee'
        ? a.wind
          ? smooth(wind / 0.72)
          : 1 - smooth((age - 3) / 7)
        : 0,
    load: reduced ? 0 : load,
    thrust: reduced ? 0 : thrust,
    recoil: reduced ? 0 : recoil,
    open: reduced ? 0 : a.wind ? smooth(wind * 2.6) * (1 - smooth((wind - 0.72) / 0.28)) : 0,
    age,
    reach: 0,
    stance: 0,
  }
}
export type Motion = ReturnType<typeof motion>
export function arrange(
  list: Actor[],
  art: Map<number, Sprite>,
  tick: number,
  reduced: boolean,
  view?: View,
) {
  const bodies = list.map((a, i) => {
    const { x, y } = pos(a, view),
      image = art.get(a.id)
    const age = tick - a.born
    const anchored = !!view && a.origin !== undefined
    const size =
      forms[a.species].size * (view ? 1 : 0.86) * (anchored || reduced ? 1 : clamp(age / 7, 0.08, 1))
    const halfW = size * (image?.halfWidth ?? 0.5)
    const halfH = (size * ((image?.foot ?? 224) - 128)) / 192
    const allies = list
      .slice(0, i)
      .filter((b) => a.side === b.side && Math.abs(a.y - b.y) < 550 && Math.abs(a.x - b.x) < 1250).length
    const floor = y - allies * size * 0.35 * smooth((age - SETTLE) / 7)
    return {
      a,
      x,
      y: floor - halfH,
      foot: floor,
      halfW,
      halfH,
      size,
      anchored,
      image,
      side: a.side,
      animation: motion(a, tick, reduced),
    }
  })
  // Solve distances in screen space. A tall giraffe and a wide crocodile
  // occupy different amounts of space even for the same simulation distance.
  const pairs = bodies.flatMap((p, i) =>
    bodies.slice(i + 1).flatMap((q) => {
      const a = p.a,
        b = q.a
      if (a.side === b.side || (a.target !== b.id && b.target !== a.id)) return []
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      const last = !a.hp ? a.hit : !b.hp ? b.hit : tick
      const weight = smooth((2050 - distance) / 930) * (1 - smooth((tick - last - 2) / 6))
      if (!weight) return []
      const sign = b.x === a.x ? (a.side ? -1 : 1) : Math.sign(b.x - a.x)
      return [{ p, q, weight, sign }]
    }),
  )
  for (const { p, q, weight, sign } of pairs) {
    if (p.a.target === q.a.id) {
      p.side = sign < 0 ? 1 : 0
      p.animation.stance = weight
    }
    if (q.a.target === p.a.id) {
      q.side = sign > 0 ? 1 : 0
      q.animation.stance = weight
    }
  }
  for (let pass = 0; pass < 3; pass++)
    for (const { p, q, weight, sign } of pairs) {
      const gap = p.halfW + q.halfW + Math.min(p.size, q.size) * 0.055
      const k = 0.5 * (1 - Math.cbrt(1 - weight))
      const dx = (q.x - p.x - sign * gap) * k
      const dy = (q.foot - p.foot - clamp(q.foot - p.foot, -14, 14)) * k
      p.x += dx
      q.x -= dx
      p.y += dy
      q.y -= dy
      p.foot += dy
      q.foot -= dy
    }
  for (const p of bodies) {
    const m = p.animation
    const dir = p.side ? -1 : 1
    const target = bodies.find((q) => q.a.id === p.a.target)
    m.reach = target
      ? clamp((Math.abs(target.x - p.x) - p.halfW - target.halfW) / p.size + 0.07, 0.08, 0.2)
      : 0.1
    const jump = ['dive', 'kick', 'sting', 'wing'].includes(m.move)
    const shift = p.size * (m.thrust * m.reach * (jump ? 1.1 : 0.78) - m.load * 0.083 - m.recoil * 0.083)
    p.x += dir * shift
    p.y += p.size * (m.load * 0.043 - m.recoil * 0.04 - (jump ? m.thrust * 0.09 : 0))
  }
  // Keep silhouettes inside the viewport near a sideline. Move the
  // encounter as a group so the point of contact stays fixed between them.
  for (const { p, q, weight } of pairs) {
    const left = Math.min(p.x - p.halfW, q.x - q.halfW)
    const right = Math.max(p.x + p.halfW, q.x + q.halfW)
    const top = Math.min(p.y - p.halfH, q.y - q.halfH)
    const dx = weight * (Math.max(0, 5 - left) - Math.max(0, right - (view?.w ?? 1000) + 5))
    const dy = weight * Math.max(0, 28 - top)
    for (const b of [p, q]) {
      b.x += dx
      b.y += dy
      b.foot += dy
    }
  }
  return bodies
}
export type Body = ReturnType<typeof arrange>[number]

// Apply the same deformation to bound outline and texture vertices. Work
// in the animal's own forward axis so a mirrored sketch uses the same pose.
export function flex(p: Pt, rest: Pt, facing: number, foot: number, m: Motion): Pt {
  const { move, load, thrust, recoil, stance, open } = m
  const blend = stance * 0.86
  let x = (p.x + (rest.x - p.x) * blend - 128) * facing
  let y = p.y + (rest.y - p.y) * blend
  const front = smooth((x + 12) / 88)
  const low = smooth((y - 124) / 65)
  const high = 1 - low
  const drive = thrust - load * 0.56
  x += high * (drive * 11 - recoil * 19)
  y += (foot - y) * (load * 0.07 + recoil * 0.09)
  if (move === 'bite' || move === 'peck' || move === 'pinch') {
    x += front * drive * 16
    y += front * open * clamp((y - 128) / 20, -1, 1) * 15
  } else if (move === 'swipe' || move === 'kick') {
    x += front * low * drive * (move === 'kick' ? 38 : 24)
    y -= front * low * (load * 19 + thrust * 30)
  } else if (move === 'bash' || move === 'swing') {
    y += front * high * (thrust * 17 - load * 14)
    x += front * drive * 13
  } else if (move === 'tail' || move === 'wing') {
    y += (front - 0.5) * drive * 39
  } else if (move === 'dive' || move === 'sting') {
    y += front * (thrust * 17 - load * 16)
  }
  return { x: 128 + x * facing, y }
}
