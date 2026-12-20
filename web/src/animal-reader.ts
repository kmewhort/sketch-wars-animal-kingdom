import type { Ink } from './ink'
import { roster } from '../../packages/sim/content.ts'

// Match NumPy's round-to-even when token coordinates land on a half pixel.
function round(n: number) {
  const i = Math.floor(n)
  return n - i === 0.5 ? i + (i % 2) : Math.round(n)
}
export function features(ink: Ink) {
  const points = ink.flat()
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y)
  const left = Math.min(...xs),
    top = Math.min(...ys)
  const k = 255 / Math.max(1e-6, Math.max(...xs) - left, Math.max(...ys) - top)
  const norm = ink.map((line) => line.map((p) => ({ x: (p.x - left) * k, y: (p.y - top) * k, t: p.t })))
  let eps = 2
  const thin = () =>
    norm.map((line) => {
      const keep = [line[0]]
      for (const p of line.slice(1)) {
        const q = keep.at(-1)!
        if (Math.hypot(p.x - q.x, p.y - q.y) >= eps) keep.push(p)
      }
      if (keep.at(-1) !== line.at(-1)) keep.push(line.at(-1)!)
      return keep
    })
  let lines = thin()
  while (lines.flat().length > 250 && eps < 64) {
    eps *= 1.4
    lines = thin()
  }
  const data = new Float32Array(250 * 8),
    last = new Float32Array(250)
  let n = 0,
    x0 = 0,
    y0 = 0,
    px = 0,
    py = 0,
    pt = 0,
    xmin = 255,
    ymin = 255,
    xmax = 0,
    ymax = 0
  for (const line of lines)
    for (const [i, p] of line.entries()) {
      if (n === 250) break
      const x = round(p.x),
        y = round(p.y)
      if (!n) {
        x0 = px = x
        y0 = py = y
        pt = p.t
      }
      const dt = Math.min(65535, round(Math.max(0, p.t - pt)))
      xmin = Math.min(xmin, x)
      ymin = Math.min(ymin, y)
      xmax = Math.max(xmax, x)
      ymax = Math.max(ymax, y)
      const s = Math.max(16, xmax - xmin, ymax - ymin)
      data.set(
        [
          (x - x0) / s,
          (y - y0) / s,
          (x - xmin) / s,
          (y - ymin) / s,
          (4 * (x - px)) / s,
          (4 * (y - py)) / s,
          Math.log1p(dt) / 6,
          i === 0 ? 1 : 0,
        ],
        8 * n++,
      )
      px = x
      py = y
      pt = p.t
    }
  last[n - 1] = 1
  return { data, last }
}
type Scores = [string, number][]
let run: ((ink: Ink) => Promise<Scores>) | undefined
export function localGPU() {
  return run
}
export async function loadGPU() {
  if (!isSecureContext || !('gpu' in navigator))
    throw Error('WebGPU needs a secure context and compatible browser')
  const adapter = await (
    navigator.gpu as {
      requestAdapter: () => Promise<{ info: { isFallbackAdapter: boolean; vendor: string } } | null>
    }
  ).requestAdapter()
  if (!adapter || adapter.info.isFallbackAdapter) throw Error('Hardware WebGPU unavailable')
  const path = '/animal-model/ort.webgpu.min.mjs'
  const ort = await import(/* @vite-ignore */ path)
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmPaths = location.origin + '/animal-model/'
  ort.env.webgpu.adapter = adapter
  const session = await ort.InferenceSession.create('/animal-model/animals.onnx', {
    executionProviders: ['webgpu'],
  })
  const infer = async (ink: Ink) => {
    const { data, last } = features(ink)
    const result = await session.run({
      features: new ort.Tensor('float32', data, [250, 8]),
      last: new ort.Tensor('float32', last, [1, 250]),
    })
    const scores = result.scores.data as Float32Array
    if (scores.length !== roster.length + 1 || !scores.every(Number.isFinite))
      throw Error('Invalid classifier output')
    const index = scores.indexOf(Math.max(...scores))
    result.scores.dispose()
    return index === roster.length
      ? []
      : [[roster[index].name.toLowerCase(), scores[index]] as [string, number]]
  }
  await infer([
    [
      { x: 0, y: 0, t: 0 },
      { x: 10, y: 10, t: 20 },
    ],
  ])
  // Serialize simultaneous strokes on a single WebGPU session.
  let previous = Promise.resolve()
  run = (ink) => {
    const next = previous.then(() => infer(ink))
    previous = next.then(
      () => {},
      () => {
        run = undefined
      },
    )
    return next
  }
  return adapter.info.vendor
}
