// Adapted training drawings from Google Quick, Draw! (CC BY 4.0), see docs/drawings.md.
import drawings from './drawings.json' with { type: 'json' }
import { aliases, clamp, roster } from '../../packages/sim/content.ts'
import type { Pt } from './core/animate-core.ts'
export type Ink = (Pt & { t: number; p?: number })[][]
export function valid(ink: Ink) {
  return (
    Array.isArray(ink) &&
    ink.length > 0 &&
    ink.length <= 100 &&
    ink.every(
      (s) =>
        Array.isArray(s) &&
        s.length > 0 &&
        s.every(
          (q) =>
            q &&
            Number.isFinite(q.t) &&
            Number.isFinite(q.x) &&
            Number.isFinite(q.y) &&
            Math.abs(q.x) <= 512 &&
            Math.abs(q.y) <= 512,
        ),
    ) &&
    ink.flat().length <= 5000
  )
}
export function fit(strokes: Ink, span = 192) {
  const pts = strokes.flat(),
    xs = pts.map((p) => p.x),
    ys = pts.map((p) => p.y)
  const x = Math.min(...xs),
    y = Math.min(...ys),
    w = Math.max(...xs) - x,
    h = Math.max(...ys) - y
  const k = span / Math.max(1, w, h)
  return strokes.map((s) =>
    s.map((p) => ({ ...p, x: 128 + (p.x - x - w / 2) * k, y: 128 + (p.y - y - h / 2) * k })),
  )
}
// Original pen paths for the field guide, the rival and the motion lab.
function example(id: number): Ink {
  const paths: Ink = []
  let time = 0
  function line(...v: number[]) {
    const stroke: Ink[number] = []
    for (let i = 0; i < v.length; i += 2) {
      const x = v[i],
        y = v[i + 1],
        a = stroke.at(-1) ?? { x, y },
        steps = Math.max(1, Math.ceil(Math.hypot(a.x - x, a.y - y) / 3))
      for (let j = 1; j <= steps; j++)
        stroke.push({ x: a.x + ((x - a.x) * j) / steps, y: a.y + ((y - a.y) * j) / steps, t: (time += 11) })
    }
    paths.push(stroke)
    time += 80
  }
  function oval(x: number, y: number, w: number, h = w) {
    const pts: number[] = []
    for (let i = 0; i <= 32; i++) {
      const a = (i * Math.PI) / 16
      pts.push(x + w * Math.cos(a), y + h * Math.sin(a))
    }
    line(...pts)
  }
  function eye(x: number, y: number) {
    oval(x, y, 2)
    line(x - 1, y, x + 1, y)
  }
  const sample = (drawings as Record<string, { id: number; lines: number[][][] }>)[
    roster[id].name.toLowerCase()
  ]
  if (sample) {
    let t = 0
    return fit(
      sample.lines.map((line) => line.map(([x, y, dt]) => ({ x, y, t: (t += dt) }))),
      202,
    )
  }
  switch (roster[id].name) {
    case 'Deer':
      line(72, 24, 60, 13, 56, -15, 61, -5, 67, 2, 63, -30)
      line(78, 24, 83, 5, 84, -27, 88, -3, 95, -18, 91, 7, 83, 17)
      line(
        14,
        52,
        5,
        41,
        18,
        44,
        58,
        45,
        70,
        23,
        84,
        24,
        98,
        31,
        93,
        37,
        80,
        37,
        73,
        60,
        72,
        92,
        67,
        92,
        64,
        66,
        29,
        66,
        24,
        92,
        19,
        92,
        18,
        64,
        14,
        52,
      )
      line(34, 66, 32, 87, 27, 87)
      line(57, 66, 55, 87, 51, 87, 50, 66)
      eye(80, 29)
      break
    case 'Frog':
      oval(47, 62, 35, 21)
      oval(32, 40, 12)
      oval(65, 40, 12)
      eye(36, 40)
      eye(69, 40)
      line(32, 62, 41, 67, 55, 67, 66, 61)
      line(19, 60, 5, 54, 2, 66, 19, 82, 7, 84)
      line(78, 60, 91, 53, 94, 65, 76, 82, 90, 84)
      line(36, 75, 32, 88, 39, 86)
      line(59, 75, 62, 88, 53, 86)
      break
    case 'Bee':
      oval(38, 29, 16, 20)
      oval(60, 28, 12, 19)
      oval(46, 60, 35, 23)
      line(24, 43, 29, 58, 24, 77)
      line(37, 38, 42, 58, 37, 81)
      line(51, 38, 55, 56, 51, 82)
      eye(68, 54)
      line(64, 66, 70, 69, 79, 65)
      line(11, 56, 1, 61, 12, 64)
      line(72, 44, 77, 30, 85, 27)
      oval(86, 26, 3)
      break
    case 'Turtle':
      oval(84, 54, 14, 12)
      eye(89, 51)
      oval(27, 75, 9, 7)
      oval(60, 75, 9, 7)
      line(6, 66, 11, 47, 23, 32, 39, 27, 55, 30, 68, 41, 76, 66, 6, 66, 21, 73, 61, 73, 76, 66)
      line(22, 66, 31, 48, 49, 48, 58, 66)
      line(31, 48, 23, 32)
      line(49, 48, 56, 31)
      break
    case 'Rabbit':
      oval(42, 67, 30, 22)
      oval(66, 43, 21, 19)
      oval(54, 16, 6, 17)
      oval(70, 13, 6, 15)
      oval(11, 60, 10)
      oval(39, 85, 15, 6)
      oval(70, 83, 11, 5)
      eye(74, 40)
      line(82, 47, 87, 46, 86, 49)
      line(76, 51, 95, 54)
      break
    case 'Snake':
      line(
        2,
        79,
        18,
        74,
        41,
        77,
        61,
        72,
        61,
        64,
        35,
        60,
        26,
        54,
        23,
        45,
        30,
        35,
        62,
        30,
        72,
        20,
        87,
        22,
        95,
        31,
        88,
        39,
        73,
        38,
        42,
        43,
        41,
        48,
        68,
        52,
        79,
        60,
        79,
        73,
        69,
        82,
        39,
        89,
        17,
        86,
        2,
        79,
      )
      eye(81, 27)
      line(93, 33, 101, 35, 106, 32)
      line(101, 35, 106, 40)
      break
    case 'Spider':
      oval(47, 52, 24, 22)
      eye(50, 45)
      eye(61, 45)
      for (let i = 0; i < 4; i++)
        for (const f of [-1, 1])
          line(47 + f * 20, 40 + i * 8, 47 + f * 34, 17 + i * 19, 47 + f * 44, 27 + i * 20)
      line(48, 56, 52, 63, 58, 56)
      break
    case 'Eagle':
      line(
        5,
        69,
        21,
        52,
        6,
        16,
        17,
        18,
        37,
        27,
        54,
        44,
        68,
        27,
        86,
        21,
        76,
        43,
        85,
        44,
        99,
        53,
        85,
        54,
        73,
        70,
        49,
        74,
        26,
        66,
        5,
        75,
        12,
        66,
        5,
        69,
      )
      line(26, 39, 41, 54, 57, 54)
      eye(76, 50)
      line(45, 74, 51, 84, 57, 79)
      break
    case 'Cat':
      line(9, 48, 10, 8, 33, 26, 63, 26, 86, 8, 90, 50, 86, 67, 68, 79, 32, 79, 13, 65, 9, 48)
      eye(31, 44)
      eye(65, 44)
      line(42, 53, 54, 53, 48, 59, 42, 53)
      line(34, 62, 40, 66, 48, 59, 55, 66, 62, 62)
      for (const d of [-1, 1])
        for (const j of [-1, 0, 1]) line(48 + d * 21, 57 + j * 5, 48 + d * 49, 58 + j * 10)
      break
    case 'Bat':
      line(
        4,
        12,
        39,
        35,
        38,
        14,
        48,
        24,
        58,
        14,
        57,
        35,
        92,
        12,
        99,
        59,
        88,
        52,
        80,
        54,
        72,
        69,
        65,
        61,
        57,
        62,
        48,
        80,
        39,
        62,
        29,
        60,
        21,
        69,
        15,
        54,
        1,
        59,
        4,
        12,
      )
      eye(43, 37)
      eye(53, 37)
      line(41, 47, 45, 51, 48, 47, 52, 51, 55, 47)
      for (const d of [-1, 1]) line(48 + d * 39, 20, 48 + d * 18, 40, 48 + d * 24, 64)
      break
    case 'Butterfly':
      for (const d of [-1, 1]) {
        line(
          50 + 5 * d,
          46,
          50 + 20 * d,
          23,
          50 + 38 * d,
          12,
          50 + 46 * d,
          18,
          50 + 44 * d,
          39,
          50 + 32 * d,
          51,
          50 + 42 * d,
          64,
          50 + 37 * d,
          82,
          50 + 27 * d,
          87,
          50 + 15 * d,
          81,
          50 + 5 * d,
          59,
        )
        oval(50 + 29 * d, 35, 7, 9)
        oval(50 + 26 * d, 67, 5)
        line(50, 28, 50 + d * 7, 12, 50 + d * 14, 9)
      }
      oval(50, 50, 6, 24)
      oval(50, 27, 7)
      break
    case 'Snail':
      oval(39, 47, 30)
      {
        const spiral: number[] = []
        for (let i = 0; i <= 86; i++) {
          const a = i / 7
          spiral.push(39 + a * 2 * Math.cos(a), 47 + a * 2 * Math.sin(a))
        }
        line(...spiral)
      }
      line(2, 78, 17, 70, 56, 71, 68, 64, 73, 43, 80, 39, 91, 44, 95, 54, 86, 72, 75, 81, 2, 78)
      line(78, 41, 74, 25)
      line(85, 41, 92, 25)
      oval(74, 23, 4)
      oval(92, 23, 4)
      line(82, 53, 87, 57, 94, 53)
      break
    case 'Crab':
      oval(50, 53, 29, 18)
      for (const d of [-1, 1]) {
        eye(50 + 8 * d, 47)
        for (let j = 0; j < 3; j++)
          line(
            50 + d * (26 - 4 * j),
            56 + j * 5,
            50 + d * (39 - 6 * j),
            59 + j * 8,
            50 + d * (44 - 6 * j),
            67 + j * 8,
          )
        line(
          50 + d * 23,
          43,
          50 + d * 34,
          34,
          50 + d * 43,
          38,
          50 + d * 49,
          29,
          50 + d * 45,
          13,
          50 + d * 36,
          27,
          50 + d * 23,
          16,
          50 + d * 23,
          29,
          50 + d * 31,
          35,
        )
      }
      line(42, 56, 50, 60, 58, 56)
      break
    case 'Octopus':
      line(18, 52, 13, 37, 16, 22, 29, 9, 44, 5, 62, 7, 76, 18, 80, 35, 75, 51, 18, 52)
      eye(35, 31)
      eye(60, 31)
      line(40, 40, 48, 44, 55, 40)
      for (let j = 0; j < 8; j++) {
        const x = 18 + 8 * j,
          d = j - 3.5
        line(x, 52, x + 2 * d, 67, x + 4 * d, 73 + 3 * (j % 2), x + 5 * d, 68)
      }
      break
    case 'Shark':
      line(
        21,
        45,
        39,
        35,
        49,
        9,
        62,
        32,
        82,
        36,
        99,
        49,
        82,
        53,
        92,
        62,
        61,
        68,
        43,
        84,
        44,
        67,
        21,
        57,
        2,
        73,
        9,
        51,
        2,
        26,
        21,
        45,
      )
      eye(80, 44)
      line(84, 53, 85, 57, 89, 52, 90, 56, 93, 51)
      for (const x of [65, 69, 73]) line(x, 43, x - 2, 55)
      break
    case 'Whale':
      line(
        15,
        56,
        10,
        40,
        0,
        32,
        8,
        28,
        18,
        33,
        28,
        24,
        34,
        26,
        27,
        38,
        27,
        49,
        42,
        46,
        60,
        28,
        81,
        28,
        95,
        40,
        99,
        62,
        90,
        73,
        67,
        79,
        44,
        76,
        25,
        68,
        15,
        56,
      )
      eye(79, 49)
      line(73, 60, 79, 65, 91, 63, 98, 57)
      line(65, 27, 58, 12, 46, 9)
      line(65, 27, 68, 7, 74, 4, 81, 9)
      break
    case 'Pig':
      oval(48, 52, 39, 25)
      oval(78, 44, 21, 20)
      oval(90, 50, 13, 8)
      eye(86, 50)
      eye(94, 50)
      eye(75, 38)
      line(64, 31, 60, 16, 77, 25)
      line(83, 25, 94, 15, 93, 32)
      for (const x of [24, 59]) line(x, 72, x, 88, x + 10, 88, x + 10, 75)
      line(10, 51, 1, 48, -4, 38, 2, 33, 6, 39, 0, 40, -6, 34)
      break
    case 'Fish':
      oval(56, 50, 36, 25)
      line(22, 47, 2, 26, 3, 74, 22, 55)
      line(44, 26, 56, 11, 67, 25)
      line(69, 29, 63, 47, 70, 73)
      eye(78, 44)
      line(80, 57, 86, 58, 91, 55)
      break
    default: {
      const name = roster[id].name
      for (const x of [20, 35, 57, 70]) line(x, 66, x - 2, 87, x + 7, 87, x + 7, 67)
      oval(46, 52, 35, 22)
      if (name === 'Lion') oval(75, 37, 27)
      if (name === 'Giraffe') {
        line(58, 34, 66, -15, 77, -15, 72, 39)
        oval(79, -15, 16, 10)
        eye(84, -16)
        for (const y of [0, 15, 30]) oval(68, y, 3)
      } else {
        oval(79, 41, 18, 16)
        eye(84, 37)
        line(86, 48, 91, 50, 96, 46)
      }
      if (name === 'Elephant') {
        oval(63, 39, 14, 20)
        line(92, 50, 93, 68, 102, 68, 106, 60, 111, 63, 106, 78, 92, 80, 86, 73, 85, 55)
      }
      if (name === 'Tiger' || name === 'Mongoose' || name === 'Lion') {
        line(65, 31, 62, 18, 76, 26)
        line(83, 25, 93, 18, 94, 33)
        if (name === 'Tiger') for (const x of [25, 38, 51]) line(x, 35, x + 6, 48, x + 6, 32)
      }
      if (name === 'Rhino') line(91, 31, 105, 14, 99, 42)
      if (name === 'Porcupine') for (let x = 15; x < 65; x += 9) line(x, 39, x - 13, 10, x + 9, 34)
      line(12, 46, 3, 31, 7, 26)
    }
  }
  return fit(paths, 202)
}
export const examples = roster.map((_, i) => example(i))
function raster(ink: Ink) {
  const pixels = new Set<number>()
  for (const s of fit(ink, 212))
    for (const [i, p] of s.entries()) {
      const a = s[i - 1] ?? p,
        n = Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / 3) || 1
      for (let j = 0; j <= n; j++)
        pixels.add(
          Math.floor((a.y + ((p.y - a.y) * j) / n) / 8) * 32 + Math.floor((a.x + ((p.x - a.x) * j) / n) / 8),
        )
    }
  return pixels
}
const models = examples.map(raster)
export function analyze(ink: Ink) {
  const pixels = raster(ink)
  const near = new Set<number>()
  for (const p of pixels) for (const offset of [0, 1, -1, 32, -32, 31, -31, 33, -33]) near.add(p + offset)
  const coverage = pixels.size / Math.max(1, near.size)
  const detail = clamp((pixels.size - 52) / 164) * clamp((0.76 - coverage) / 0.26)
  const scores = models.map((m) => {
    let overlap = 0
    for (const p of m) if (near.has(p)) overlap++
    return clamp((overlap / Math.max(m.size, pixels.size) - 0.24) * 1.35)
  })
  return { scores, detail, rank: rank(scores), quality: (id: number) => quality(scores[id], detail) }
}
export const rank = (scores: number[]) => scores.map((_, i) => i).sort((a, b) => scores[b] - scores[a])
export const quality = (r: number, d: number) => clamp(r) * (0.6 + 0.4 * clamp(d))
export function predictions(rows: [string, number][]) {
  const scores = roster.map(() => 0)
  for (const [word, p] of rows) {
    const i = roster.findIndex((s) => s.name.toLowerCase() === word.toLowerCase() || s.name === aliases[word])
    if (i >= 0) scores[i] = clamp(scores[i] + p)
  }
  return scores
}
export function anatomy(ink: Ink, id: number) {
  const name = roster[id].name
  if (!['Bee', 'Eagle', 'Turtle', 'Frog'].includes(name) || ink.length < 3) return 0
  const paths = fit(ink).map((s) => {
    const xs = s.map((p) => p.x),
      ys = s.map((p) => p.y)
    return {
      w: Math.max(...xs) - Math.min(...xs),
      h: Math.max(...ys) - Math.min(...ys),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    }
  })
  const part = paths.find((p) =>
    name === 'Turtle'
      ? p.w > 108 && p.h > 45
      : name === 'Frog'
        ? p.top >= 120 && p.bottom > 174 && p.w > 15
        : p.top < 72 && p.bottom < 142 && p.h > 36,
  )
  if (!part) return 0
  return clamp((name === 'Turtle' ? part.w - 136 : part.h - 56) / 300, -0.1, 0.1)
}
