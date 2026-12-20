import { clamp, roster } from '../../../packages/sim/content.ts'
import type { Body } from './combat'
import { dark, ellipse, stroke, type C } from './art'
import type { Pt } from '../core/animate-core'

// Choose an ink point on the facing contour, even for narrow or irregular drawings.
export function contact(p: Body, t: Body): Pt {
  const dir = p.side ? -1 : 1
  const aim = { x: t.x - dir * t.halfW, y: clamp(p.y, t.y - t.halfH * 0.52, t.y + t.halfH * 0.52) }
  return nearest(t, aim)
}
function nearest(body: Body, aim: Pt) {
  let point = aim,
    best = Infinity
  for (const q of body.image?.outlinePoints ?? []) {
    const d = (q.x - aim.x) ** 2 + 1.35 * (q.y - aim.y) ** 2
    if (d < best) {
      point = q
      best = d
    }
  }
  return point
}
function flare(c: C, x: number, y: number, age: number, r: number) {
  const k = age / 7
  c.save()
  c.translate(x, y)
  c.globalAlpha *= 1 - k * k
  c.rotate(k * 0.43)
  c.lineJoin = 'round'
  c.beginPath()
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    const len = r * (i % 2 ? 0.32 : i % 4 ? 0.72 : 1) * (1 + 0.4 * k)
    c.lineTo(len * Math.cos(a), len * Math.sin(a))
  }
  c.closePath()
  c.strokeStyle = '#ad4c12'
  c.lineWidth = 3
  c.stroke()
  c.fillStyle = '#ffcb39'
  c.fill()
  ellipse(c, 0, 0, r * 0.34, r * 0.34, '#fffbe2')
  for (let i = 0; i < 7; i++) {
    const a = (i * 2 * Math.PI) / 7
    const ray = (d: number) => ({ x: Math.cos(a) * d * r, y: Math.sin(a) * d * r })
    stroke(c, [ray(0.86 + k), ray(1.28 + k)], '#fffade', 4 * (1 - k))
  }
  c.restore()
}
export function strikeFX(c: C, p: Body, t: Body, reduced: boolean) {
  const m = p.animation
  if (reduced || (!p.a.wind && m.age >= 9)) return
  const { move, age, thrust, open, load } = m
  const end = contact(p, t)
  const dir = p.side ? -1 : 1
  const unit = clamp(p.size / 165, 0.73, 1.24)
  const color = roster[p.a.species].color
  const bee = p.image && p.image.stinger >= 0
  if (bee && m.turn < 0.85) return
  const from = bee
    ? p.image!.outlinePoints[p.image!.stinger]
    : nearest(p, {
        x: p.x + dir * p.halfW * 0.68,
        y: p.y + p.halfH * (move === 'kick' ? 0.31 : move === 'swipe' ? 0.16 : -0.06),
      })
  const angle = Math.atan2(end.y - from.y, end.x - from.x)
  const length = Math.hypot(end.x - from.x, end.y - from.y) / unit
  const active = clamp(load + thrust)
  const extent = Math.max(0, length - 6) * thrust
  c.save()
  c.translate(from.x, from.y)
  c.rotate(angle)
  c.scale(unit, unit * dir)
  c.lineJoin = c.lineCap = 'round'
  function curve(
    x: number,
    y: number,
    cx: number,
    cy: number,
    x2: number,
    y2: number,
    w: number,
    ink: string,
  ) {
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(cx, cy, x2, y2)
    c.lineWidth = w
    c.strokeStyle = ink
    c.stroke()
  }
  function appendage(x: number, y: number, bend: number, width: number, paint = color) {
    curve(0, 0, x * 0.48, bend, x, y, width + 5, dark)
    curve(0, 0, x * 0.48, bend, x, y, width, paint)
  }
  c.globalAlpha *= clamp(active * 3)
  switch (move) {
    case 'swipe':
    case 'kick': {
      const paw = move === 'swipe',
        up = paw ? -1 : 1
      const x = extent + load * 10,
        y = up * (load * 27 - thrust * (age < 9 ? clamp(age / 6) : 0) * 15)
      appendage(x, y, up * 18, 16)
      ellipse(c, x, y, 17, 14, dark)
      ellipse(c, x, y, 14, 11, color)
      if (paw) {
        for (const d of [-1, 0, 1]) {
          ellipse(c, x + 10, y + d * 7, 6, 5, dark)
          ellipse(c, x + 10, y + d * 7, 4, 3, color)
          if (thrust > 0.14) {
            const v = x + d * 9
            curve(v - 21, y - 43, v + 22, y - 26, v + 9, y + 10, 5, '#fffad0')
            curve(v - 21, y - 43, v + 22, y - 26, v + 9, y + 10, 2, '#ffad3c')
          }
        }
      } else {
        stroke(
          c,
          [
            { x: x + 9, y: y - 8 },
            { x: x + 9, y: y + 8 },
          ],
          dark,
          9,
        )
        for (const h of [21, 28]) curve(-8, h + 10, x * 0.5, h, x, y + 13, 3, '#fff8c0')
      }
      break
    }
    case 'peck':
    case 'bite':
    case 'pinch': {
      const reach = extent + open * clamp(length * 0.4, 8, 25)
      const gape = open * 16 + thrust * 3
      for (const d of [-1, 1]) {
        c.beginPath()
        c.moveTo(0, d * 3)
        c.quadraticCurveTo(reach * 0.43, d * (gape + 25), reach + 12, d * gape)
        c.lineTo(0, d * 2)
        c.closePath()
        c.fillStyle = move === 'peck' ? '#ffb433' : color
        c.fill()
        c.lineWidth = 3
        c.strokeStyle = dark
        c.stroke()
        if (move === 'bite' && open > 0.15) {
          for (const f of [0.42, 0.69, 0.88]) {
            const x = (reach + 10) * f,
              y = d * (2 + gape * f)
            c.beginPath()
            c.moveTo(x - 5, y)
            c.lineTo(x + 1, y - d * 9)
            c.lineTo(x + 5, y)
            c.fillStyle = '#fff8d6'
            c.fill()
            c.stroke()
          }
        }
      }
      break
    }
    case 'tongue':
    case 'web':
    case 'ink': {
      const tone = move === 'web' ? '#fffdf5' : move === 'ink' ? '#62469a' : '#f6637b'
      appendage(length * thrust, 0, 14 * (1 - thrust), move === 'web' ? 3 : 8, tone)
      ellipse(c, length * thrust, 0, 10, 7, tone)
      if (move === 'web' && age < 7)
        for (let i = 0; i < 6; i++) {
          c.save()
          c.translate(length, 0)
          c.rotate((i * Math.PI) / 3)
          stroke(
            c,
            [
              { x: 0, y: 0 },
              { x: 30, y: 0 },
            ],
            '#fffefa',
            2,
          )
          curve(22, 0, 12, 7, 11, 19, 2, '#fffefa')
          c.restore()
        }
      break
    }
    case 'sting':
    case 'dive': {
      const tip = length * thrust
      for (const dy of [-10, 10]) curve(-25, dy * 2, 0, dy, tip, 0, 4, '#fff8ce')
      c.beginPath()
      c.moveTo(0, -7)
      c.lineTo(tip, 0)
      c.lineTo(0, 7)
      c.fillStyle = dark
      c.fill()
      break
    }
    case 'throw': {
      const h = -Math.sin(thrust * Math.PI) * 38
      curve(0, 0, extent * 0.5, h - 15, extent, h, 4, '#fff7ce')
      ellipse(c, extent, h, 11, 10, dark)
      ellipse(c, extent, h, 8, 7, '#dc8134')
      break
    }
    case 'echo':
    case 'wing':
    case 'tail':
    case 'swing':
    case 'bash': {
      const tone = move === 'echo' ? '#9360d1' : move === 'tail' ? '#86efff' : '#fffbca'
      for (const r of [0, 12]) {
        const x = length * thrust - r
        curve(x - 19, -32, x + 19, 0, x - 19, 32, 5, tone)
      }
      break
    }
  }
  c.restore()
  if (age < 7) flare(c, end.x, end.y, age, 20 * unit)
}
