import { beeFacing, beePose, gait, rate } from './gait'
import { flex, type Motion } from './combat'
import {
  bind,
  buildRig,
  familyFor,
  maskFromStrokes,
  meshFromMask,
  pose,
  rootAt,
  type Pt,
} from '../core/animate-core'
import { drawTri } from './textured-tri'
import { examples, fit, type Ink } from '../ink'
import { roster, clamp } from '../../../packages/sim/content.ts'
export type C = CanvasRenderingContext2D
export const dark = '#213732',
  team = ['#007d76', '#cd4932']
export function ellipse(c: C, x: number, y: number, w: number, h: number, color: string, angle = 0) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
  c.fill()
}
export function stroke(c: C, s: Pt[], color = dark, width = 5) {
  if (!s.length) return
  c.strokeStyle = color
  c.lineWidth = width
  c.lineCap = c.lineJoin = 'round'
  c.beginPath()
  c.moveTo(s[0].x, s[0].y)
  for (const p of s) c.lineTo(p.x, p.y)
  if (s.length === 1) c.lineTo(s[0].x + 0.1, s[0].y)
  c.stroke()
}
export function sprite(ink: Ink, id: number) {
  const s = roster[id],
    lines = fit(ink),
    mask = maskFromStrokes(lines, { cells: 17, strokeWidth: 7 })!
  const family = familyFor(s.name.toLowerCase()) ?? 'quadruped'
  const rig = buildRig(family, lines, mask),
    points = lines.flat()
  const bee = s.name === 'Bee'
  // The guide also feeds the solo rival and serialized practice replays.
  // Some profiles (e.g. a high turtle shell) fool the silhouette heuristic.
  const sample = examples[id]
  if (
    ink === sample ||
    (ink.length === sample.length &&
      ink.every(
        (line, i) =>
          line.length === sample[i].length &&
          line.every((p, j) => p.x === sample[i][j].x && p.y === sample[i][j].y),
      ))
  )
    rig.facing = ['Dolphin', 'Duck', 'Flamingo', 'Scorpion', 'Squirrel', 'Swan'].includes(s.name) ? -1 : 1
  else if (bee) rig.facing = beeFacing(lines)
  const speed = rate(s.name)
  const foot = Math.max(...points.map((p) => p.y)),
    halfWidth = Math.max(...points.map((p) => Math.abs(p.x - 128))) / 192
  const b = bind(rig, points),
    out = new Float32Array(points.length * 2)
  const mesh = meshFromMask(mask),
    mb = bind(rig, mesh.verts),
    mo = new Float32Array(mesh.verts.length * 2)
  const walk = gait(s.name, lines, [...points, ...mesh.verts])
  const stinger = bee
    ? points.reduce(
        (best, p, i) =>
          (p.x - points[best].x) * rig.facing +
            0.45 * (Math.abs(p.y - 157) - Math.abs(points[best].y - 157)) <
          0
            ? i
            : best,
        0,
      )
    : -1
  const path = {
    strideHz: 1.85,
    dx: rig.size * 22,
    dy: 0,
    flip: false,
    duration: 60,
    bank: 0,
    hops: 90,
    loop: false,
    exits: true,
  }
  const paint = document.createElement('canvas')
  paint.width = paint.height = 256
  const p = paint.getContext('2d')!
  function fill(img?: CanvasImageSource) {
    p.clearRect(0, 0, 256, 256)
    const { w, on, x0, y0, cell } = maskFromStrokes(lines, { cells: 96, strokeWidth: 3 })!
    for (let j = 0; j < on.length; j++)
      if (on[j]) p.fillRect(x0 + (j % w) * cell, y0 + Math.floor(j / w) * cell, cell + 0.5, cell + 0.5)
    p.globalCompositeOperation = 'source-atop'
    const grad = p.createLinearGradient(0, 24, 42, 210)
    grad.addColorStop(0, '#fff1b9')
    grad.addColorStop(0.56, s.color)
    grad.addColorStop(1, s.color)
    p.fillStyle = grad
    p.fillRect(0, 0, 256, 256)
    for (let j = 0; j < 67; j++)
      ellipse(
        p,
        (j * 79) % 256,
        (j * 191) % 256,
        8 + (j % 25),
        3 + (j % 11),
        j % 3 ? '#fffde520' : '#60220010',
        j * 3,
      )
    if (img) {
      // White paper must not bleach the pigment. Multiply generated detail into the base wash.
      const layer = document.createElement('canvas')
      layer.width = layer.height = 256
      const gl = layer.getContext('2d')!
      gl.drawImage(paint, 0, 0)
      gl.globalCompositeOperation = 'multiply'
      gl.drawImage(img, 0, 0, 256, 256)
      p.drawImage(layer, 0, 0)
    }
    p.globalCompositeOperation = 'source-over'
  }
  const outlinePoints: Pt[] = []
  fill()
  return {
    outlinePoints,
    stinger,
    fill,
    lines,
    foot,
    halfWidth,
    rig,
    draw(
      c: C,
      x: number,
      y: number,
      size: number,
      time: number,
      side = 0,
      hp = 1,
      look = 'Illustrated',
      attack = 0,
      hurt = 0,
      age = 2,
      still = false,
      motion?: Motion,
    ) {
      const t = still ? 0 : 10 + ((time * speed) % 40),
        root = rootAt(rig, path, t)
      if (!walk && !bee && !still) pose(rig, b, path, t, out)
      const projected = (buf: Float32Array, rest: Pt, i: number, binding: typeof b) => {
        if (still) return rest
        const face = rig.facing || 1
        const pt = bee
          ? beePose(rest, face, time, motion?.turn ?? attack)
          : walk
            ? walk(rest, binding === b ? i : i + points.length, time)
            : { x: buf[i * 2] - root.x, y: buf[i * 2 + 1] }
        if (!motion) return pt
        if (bee) return flex(pt, pt, face, foot, motion)
        const q = flex(pt, rest, face, foot, motion)
        const limb = rig.limbs[binding.limb[i]]
        if (
          limb &&
          limb.kind === 'leg' &&
          (limb.pivot.x - rig.center.x) * face > 0 &&
          (motion.move === 'swipe' || motion.move === 'kick')
        ) {
          const angle = -face * binding.weight[i] * (motion.thrust * 0.67 + motion.load * 0.3)
          const dx = q.x - limb.pivot.x,
            dy = q.y - limb.pivot.y
          q.x = limb.pivot.x + dx * Math.cos(angle) - dy * Math.sin(angle)
          q.y = limb.pivot.y + dx * Math.sin(angle) + dy * Math.cos(angle)
        }
        return q
      }
      const pts = points.map((p, i) => projected(out, p, i, b))
      const direction = side ? -1 : 1,
        scale = size / 192
      if (motion) {
        outlinePoints.length = 0
        for (const pt of pts)
          outlinePoints.push({
            x: x + (pt.x - 128) * scale * direction * (rig.facing || 1),
            y: y + (pt.y - 128) * scale,
          })
      }
      c.save()
      c.translate(x + direction * size * (attack * 0.15 - (motion ? 0 : hurt * 0.09)), y)
      c.scale((rig.facing === -1 ? -1 : 1) * direction * scale, scale)
      c.rotate(0.05 * attack - (motion ? 0 : 0.08 * hurt))
      c.translate(-128, -128)
      let start = 0
      function outline(color: string, width: number) {
        start = 0
        for (const line of lines) {
          stroke(c, pts.slice(start, start + line.length), color, width)
          start += line.length
        }
      }
      outline('#fffbdf', 11)
      if (look !== 'Ink' && hp > 0.08) {
        c.save()
        c.globalAlpha *= clamp((hp - 0.08) * 1.36)
        if (age < 0.56) {
          c.beginPath()
          c.arc(128, 137, Math.max(0, age * 350), 0, Math.PI * 2)
          c.clip()
        }
        if (still) c.drawImage(paint, 0, 0)
        else {
          if (!walk && !bee) pose(rig, mb, path, t, mo)
          const dst = mesh.verts.map((p, i) => projected(mo, p, i, mb))
          for (let i = 0; i < mesh.tris.length; i += 3) {
            const a = mesh.tris[i],
              d = mesh.tris[i + 1],
              e = mesh.tris[i + 2]
            if (hp < 0.74 && ((i * 177) % 211) / 211 > hp + 0.22) continue
            drawTri(c, paint, [mesh.verts[a], mesh.verts[d], mesh.verts[e]], [dst[a], dst[d], dst[e]])
          }
        }
        c.restore()
      }
      outline(hurt > 0.65 ? '#a3351e' : dark, 4.8 + hp * 2.3)
      c.restore()
    },
  }
}
export type Sprite = ReturnType<typeof sprite>
export function backdrop(canvas: HTMLCanvasElement, h: number, battle = false) {
  // Cache a seeded painted landscape. World coordinates are independent of the viewport.
  const c = canvas.getContext('2d')!,
    w = canvas.width,
    b = canvas.height
  let seed = 24 + h
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  c.save()
  c.scale(w / 1200, b / 760)
  const sav = h === 1,
    wood = h === 2
  // Leave the middle of the landscape open for ink and moving animals.
  const horizon = battle ? 0.64 : 1
  const aspect = battle ? ((innerHeight / innerWidth) * 1200) / 760 : 1
  c.save()
  c.scale(1, horizon)
  const sky = c.createLinearGradient(0, 0, 0, 330)
  sky.addColorStop(0, ['#8bdad4', '#ffa877', '#a0ccd0', '#a7b6dc'][h])
  sky.addColorStop(1, '#ffedb7')
  c.fillStyle = sky
  c.fillRect(0, 0, 1200, 760)
  const sun = Math.min(84, 110 / (aspect * horizon))
  ellipse(c, 853, 144, sun * 1.31 * aspect * horizon, sun * 1.31, '#fff7cc52')
  ellipse(c, 853, 144, sun * aspect * horizon, sun, '#fff4bf')
  for (let i = 0; i < 10; i++) {
    const x = rand() * 1200,
      y = 42 + rand() * 150
    for (let j = -1; j <= 1; j++) ellipse(c, x + j * 41, y + 9 * Math.abs(j), 55, j ? 11 : 24, '#fff9d984')
  }
  function hill(y: number, r: number, color: string) {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(-40, 760)
    for (let x = -40; x <= 1270; x += 7)
      c.lineTo(
        x,
        y +
          r * (Math.sin(x * 0.009 + h) + 0.45 * Math.sin(x * 0.022 + y) + 0.2 * Math.cos(x * 0.04)) +
          rand() * 4,
      )
    c.lineTo(1280, 760)
    c.fill()
  }
  hill(205, 54, sav ? '#db9370' : '#80b7a6')
  hill(242, 43, sav ? '#b97555' : '#569887')
  for (let i = 0; i < 42; i++) {
    const x = rand() * 1200,
      y = 290 + rand() * 50,
      r = 25 + rand() * 56
    c.fillStyle = sav ? '#80543b' : '#386e60'
    c.fillRect(x - 5, y - r, 10, r)
    for (let j = 0; j < 4; j++)
      ellipse(
        c,
        x + rand() * r - r / 2,
        y - r + rand() * 15,
        r * (sav ? 0.97 : 0.52),
        r * (sav ? 0.22 : wood ? 1 : 0.59),
        j % 2 ? (sav ? '#937235' : '#497e54') : sav ? '#b28a3e' : '#61985c',
      )
  }
  hill(287, 14, sav ? '#cb994e' : '#76a750')
  c.restore()
  const land = c.createLinearGradient(0, 282 * horizon, 0, 760)
  land.addColorStop(0, sav ? '#ffdb8d' : '#dce486')
  land.addColorStop(0.76, sav ? '#eba857' : '#9bc65e')
  land.addColorStop(1, '#488453')
  c.fillStyle = land
  c.fillRect(0, 305 * horizon, 1200, 760 - 305 * horizon)
  for (let i = 0; i < 900; i++)
    ellipse(
      c,
      rand() * 1200,
      308 * horizon + rand() * (748 - 308 * horizon),
      2 + rand() * 25,
      rand() * 3,
      i % 2 ? '#fffcc538' : '#6a642713',
    )
  if (battle) {
    // Break up the meadow with small clumps of grass and wildflowers.
    c.save()
    for (let i = 0; i < 72; i++) {
      const x = rand() * 1200,
        y = 212 + rand() * 450
      const scale = (0.4 + y / 900) * Math.min(1, 1 / aspect)
      for (let j = -1; j <= 1; j++)
        ellipse(
          c,
          x + j * 4 * scale * aspect,
          y,
          1.6 * scale,
          7 * scale,
          sav ? '#ad723037' : '#5e8d3440',
          j * 0.65,
        )
      if (i % 4 === 0) {
        for (let j = 0; j < 5; j++)
          ellipse(
            c,
            x + Math.sin(j * 1.257) * 4 * scale * aspect,
            y - 7 * scale + Math.cos(j * 1.257) * 4 * scale,
            2.7 * scale * aspect,
            2.7 * scale,
            '#fffde9ba',
          )
        ellipse(c, x, y - 7 * scale, 2.7 * scale * aspect, 2.7 * scale, '#ffba45')
      }
    }
    c.restore()
  }
  if (h === 0 || h === 3) {
    hill(656, 18, '#fbde98')
    hill(676, 16, '#59b8af')
    for (let i = 0; i < 80; i++) ellipse(c, rand() * 1200, 690 + rand() * 65, rand() * 40, 2, '#e1fbc17a')
  }
  for (const f of [0, 1]) {
    c.save()
    if (f) {
      c.translate(1200, 0)
      c.scale(-1, 1)
    }
    if (battle) {
      c.translate(0, 760)
      c.scale(Math.min(1, aspect), 0.53)
      c.translate(0, -760)
    }
    for (let i = 0; i < 65; i++) {
      const x = rand() * 440 - 35,
        y = 745 + rand() * 46 + x * 0.09
      const a = -1 + rand() * 1.9
      c.save()
      c.translate(x, y)
      c.rotate(a)
      const r = 60 + rand() * 110
      ellipse(c, 0, -r / 2, r * 0.19, r, ['#1f5a49', '#3a834e', '#6e9c3e', '#144c43', '#96bd4f'][i % 5])
      stroke(
        c,
        [
          { x: 0, y: 0 },
          { x: 0, y: -r * 1.2 },
        ],
        '#fef3ae44',
        2,
      )
      c.restore()
      if (i % 6 === 0)
        for (let j = 0; j < 5; j++)
          ellipse(c, x + j * 7, y - 65 - 22 * rand(), 7, 10, j % 2 ? '#ff9260' : '#ffcb50', j)
    }
    c.restore()
  }
  for (let i = 0; i < 25500; i++)
    ellipse(c, rand() * 1200, rand() * 760, rand() * 2, rand(), i % 2 ? '#6243230d' : '#fffad818')
  c.restore()
}
