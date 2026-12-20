import { localGPU } from './animal-reader'
import { rivalInk, type Rival } from './rival'
import { examples, analyze, anatomy, quality, predictions, type Ink, valid } from './ink'
import { stroke } from './render/art'
import { roster, clamp } from '../../packages/sim/content.ts'
import { fieldSketch, placement, reframe } from './field'
import { stats } from '../../packages/sim/game.ts'

export const hosted = typeof location !== 'undefined' && location.protocol.startsWith('http')
export async function post(path: string, data: unknown, timeout = 2500) {
  const res = await fetch('/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(timeout),
  })
  if (!res.ok) throw Error('Unavailable')
  return res.json()
}
export type Pick = {
  origin?: number
  span?: number
  species: number
  quality: number
  anatomy: number
  lane: number
  ink: Ink
}
export const threshold = (online: boolean) => (online ? 0.22 : 0.39)
export function percent(score: number, online: boolean) {
  // A rounded near miss must never appear to meet the launch threshold.
  const gate = threshold(online)
  return (score < gate ? Math.min(Math.round(score * 100), gate * 100 - 1) : Math.round(score * 100)) + '%'
}
export async function identify(ink: Ink, online: boolean, anatomical: boolean, scored: boolean) {
  const local = analyze(ink)
  let id = local.rank[0]
  let r = local.scores[id]
  if (online) {
    const gpu = localGPU()
    const rows = gpu ? await gpu(ink) : await post('read', { ink })
    if (!Array.isArray(rows)) throw Error('Waiting for the reader')
    // An unsupported winner can be shown but never replaced with a playable runner-up.
    id = predictions(rows.slice(0, 1)).findIndex((n) => n > 0)
    if (id < 0) {
      const word = String(rows[0]?.[0] ?? '')
      return {
        pick: null,
        preview: null,
        name: word.charAt(0).toUpperCase() + word.slice(1),
        r: clamp(rows[0]?.[1] ?? 0),
        detail: local.detail,
      }
    }
    r = predictions(rows)[id]
  }
  const preview =
    r > 0
      ? {
          species: id,
          quality: scored ? quality(r, local.detail) : 0.5,
          anatomy: anatomical ? anatomy(ink, id) : 0,
          ink,
          lane: 1,
        }
      : null
  return {
    pick: r >= threshold(online) ? preview : null,
    preview,
    name: preview ? roster[id].name : '',
    r,
    detail: local.detail,
  }
}
const attributes = [
  ['max', 'Health'],
  ['power', 'Power'],
  ['speed', 'Speed'],
] as const
// A shared scale per attribute lets players compare different species.
const peaks = roster.map((s, species) =>
  stats({ species, seq: 0, side: 0, lane: 1, anatomy: 0.1, quality: 1 }, s.home),
)
const bars = attributes
  .map(([key, label]) => {
    const max = Math.max(...peaks.map((p) => p[key]))
    return `<span class="stat" data-stat="${key}"><i role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="${max}"></i><small></small></span>`
  })
  .join('')
const icon = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`
const eraser = icon('M4 16a2 2 0 0 1 0-3l9-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3L12 21H9z M8 9l8 8 M12 21h10')
const pen = icon('M3 21l1-5L17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20z M14 6l5 5')
export class Pad {
  root: HTMLElement
  ink: Ink = []
  revision = 0
  current: Pick | null = null
  pending = false
  full = false
  blocked = false
  history: Ink[] = []
  timer = 0
  aspect = 0
  pointer = -1
  erase = false
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  settings: () => { online: boolean; anatomical: boolean; scored: boolean; habitat: number }
  launch: (p: Pick) => boolean
  el<T extends HTMLElement = HTMLElement>(selector: string) {
    return this.root.querySelector<T>(selector)!
  }
  constructor(root: HTMLElement, side: number, settings: Pad['settings'], launch: Pad['launch']) {
    this.settings = settings
    this.launch = launch
    this.root = root
    root.innerHTML = `
      <div class="score"><h3>${side ? 'Coral ◆' : 'Teal ●'}</h3><span class="life"></span><span class="slots"></span></div>
      <div class="pad"><canvas aria-label="${side ? 'Coral' : 'Teal'} drawing field"></canvas></div>
      <div class="tag" role="status" hidden><div class="guess"><b class="name"></b><span class="confidence"></span><i class="spinner" aria-label="Recognizing" hidden></i></div>
      <div class="bars" hidden>${bars}</div><span class="msg"></span></div>
      <div class="tools">
        <button aria-label="Erase" title="Erase">${eraser}</button>
        <button aria-label="Clear" title="Clear">${icon('M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7')}</button>
        <button class="deploy"></button>
      </div>`
    const c = (this.canvas = this.el<HTMLCanvasElement>('canvas'))
    this.ctx = c.getContext('2d')!
    new ResizeObserver(() => this.draw()).observe(c)
    c.onpointerdown = (e) => {
      if (this.pointer >= 0 || this.blocked) return
      this.pointer = e.pointerId
      c.setPointerCapture(e.pointerId)
      this.save()
      if (!this.erase) this.ink.push([])
      this.add(e)
      this.invalidate()
      this.draw()
    }
    c.onpointermove = (e) => {
      if (e.pointerId !== this.pointer) return
      const pts = e.getCoalescedEvents?.()
      for (const p of pts?.length ? pts : [e]) this.add(p)
      this.draw()
    }
    c.onlostpointercapture =
      c.onpointercancel =
      c.onpointerup =
        (e) => {
          if (this.pointer !== e.pointerId) return
          this.pointer = -1
          this.changed()
        }
    const [erase, clear] = root.querySelectorAll<HTMLButtonElement>('.tools button')
    erase.onclick = () => {
      if (this.pointer < 0 && !this.blocked) this.setErase(!this.erase)
    }
    clear.onclick = () => {
      if (!this.blocked && this.pointer < 0) {
        if (this.ink.length) this.save()
        this.ink = []
        this.setErase(false)
        this.changed()
      }
    }
    this.el('.deploy').onclick = () => this.send()
    this.reset()
  }
  setErase(value: boolean) {
    this.erase = value
    const b = this.el('.tools button')
    b.classList.toggle('chosen', value)
    b.setAttribute('aria-label', (b.title = value ? 'Pen' : 'Erase'))
    b.innerHTML = value ? pen : eraser
    this.canvas.style.cursor = value ? 'cell' : 'crosshair'
  }
  undo() {
    if (!this.blocked && this.pointer < 0 && this.history.length) {
      this.ink = this.history.pop()!
      this.changed()
    }
  }
  save() {
    if (this.history.length >= 25) this.history.shift()
    this.history.push(structuredClone(this.ink))
  }
  add(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    const x = clamp((e.clientX - rect.x) / rect.width) * 256,
      y = clamp((e.clientY - rect.y) / rect.height) * 256
    if (this.erase) {
      this.ink = this.ink.flatMap((s) => {
        const result: Ink = [[]]
        for (const p of s) {
          if (Math.hypot((p.x - x) * rect.width, (p.y - y) * rect.height) < 16 * 256) {
            if (result.at(-1)!.length) result.push([])
          } else result.at(-1)!.push(p)
        }
        return result.filter((a) => a.length)
      })
    } else {
      const s = this.ink.at(-1)!,
        last = s.at(-1)
      if (!last || Math.hypot((x - last.x) * rect.width, (y - last.y) * rect.height) > 1.25 * 256)
        s.push({ x, y, t: e.timeStamp, p: e.pressure })
    }
  }
  rival?: Rival
  reduced = false
  lastProgress = -1
  drawRival(rival: Rival, reduced: boolean) {
    if (this.rival === rival && this.lastProgress === rival.progress && this.reduced === reduced) return
    this.lastProgress = rival.progress
    this.rival = rival
    this.reduced = reduced
    this.draw()
  }
  draw() {
    const c = this.canvas,
      ctx = this.ctx
    const { width: w, height: h } = c.getBoundingClientRect()
    if (!w || !h) return
    const rival = this.rival,
      order = rival?.order
    if (rival) {
      this.ink = order
        ? rivalInk(examples[order.species], rival.progress, order.lane, w, h, this.reduced)
        : []
    } else if (this.aspect && this.aspect !== w / h) {
      this.ink = reframe(this.ink, this.aspect, w / h)
      this.history = this.history.map((ink) => reframe(ink, this.aspect, w / h))
    }
    this.aspect = w / h
    const ratio = Math.min(devicePixelRatio, 2)
    if (c.width !== Math.round(w * ratio) || c.height !== Math.round(h * ratio)) {
      c.width = Math.round(w * ratio)
      c.height = Math.round(h * ratio)
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const tag = this.el('.tag')
    tag.hidden = !this.ink.length || (!!rival && rival.progress < 0.75)
    if (rival && order && !tag.hidden && this.el('.name').textContent !== roster[order.species].name) {
      this.el('.name').textContent = roster[order.species].name
      this.showStats(stats(order, this.settings().habitat))
    }

    if (!this.ink.length) return
    const { x, top } = placement(this.ink)
    tag.style.left = `${x * 100}%`
    tag.style.transform = `translate(clamp(${4 - x * w}px, -50%, calc(${w * (1 - x) - 4}px - 100%)),calc(-100% - 7px))`
    tag.style.top = `${top * 100}%`
    const size = clamp(Math.min(w, h) / 110, 3, 6)
    const lines = this.ink.map((line) => line.map((p) => ({ x: (p.x * w) / 256, y: (p.y * h) / 256 })))
    for (const line of lines) stroke(ctx, line, '#fff9e5de', size + 3)
    for (const line of lines) stroke(ctx, line, undefined, size)
    if (rival && !this.reduced && rival.progress < 1) {
      const tip = lines.at(-1)!.at(-1)!
      ctx.beginPath()
      ctx.arc(tip.x, tip.y, size + 2, 0, Math.PI * 2)
      ctx.fillStyle = '#cd4932'
      ctx.fill()
      ctx.strokeStyle = '#fff9e5'
      ctx.lineWidth = 2
      ctx.stroke()
    }
  }
  invalidate() {
    clearTimeout(this.timer)
    this.revision++
    this.current = null
    this.el('.spinner').hidden = !this.ink.length
    if (!this.ink.length) this.clearGuess()
    this.el('.msg').textContent = ''
    this.refresh()
  }
  clearGuess() {
    this.el('.name').textContent = ''
    this.el('.confidence').textContent = ''
    this.el('.bars').hidden = true
    this.el('.spinner').hidden = true
  }
  showGuess(result: Awaited<ReturnType<typeof identify>>, opts: ReturnType<Pad['settings']>) {
    const { pick, preview, name, r } = result
    this.current = pick
    this.clearGuess()
    this.el('.name').textContent = name || '?'
    this.el('.confidence').textContent = name ? '(' + percent(r, opts.online) + ')' : ''
    this.el('.msg').textContent =
      pick || !name ? '' : preview ? 'Needs ' + threshold(opts.online) * 100 + '%' : 'Unavailable'
    if (!preview) return
    this.showStats(stats({ ...preview, seq: 0, side: 0 }, opts.habitat))
  }
  showStats(values: ReturnType<typeof stats>) {
    for (const [key] of attributes) {
      const stat = this.el('[data-stat="' + key + '"]')
      const meter = stat.querySelector('i')!
      meter.setAttribute('aria-valuenow', String(values[key]))
      meter.style.setProperty(
        '--fill',
        (100 * values[key]) / Number(meter.getAttribute('aria-valuemax')) + '%',
      )
      stat.querySelector('small')!.textContent = String(values[key])
    }
    this.el('.bars').hidden = false
  }
  refresh() {
    this.el<HTMLButtonElement>('.deploy').disabled =
      this.blocked || this.full || !this.current || this.pending
  }
  changed() {
    this.invalidate()
    this.draw()
    if (!this.ink.length) return
    if (!valid(this.ink)) {
      this.clearGuess()
      this.el('.msg').textContent = 'Erase or clear'
      return
    }
    const points = this.ink.flat()
    if (!points.some((p) => Math.hypot(points[0].x - p.x, points[0].y - p.y) > 4)) {
      this.clearGuess()
      this.el('.name').textContent = '?'
      return
    }
    const rev = this.revision
    const run = async () => {
      if (rev !== this.revision) return
      if (this.pending) {
        this.timer = window.setTimeout(run, 60)
        return
      }
      this.pending = true
      this.el('.tag').setAttribute('aria-busy', 'true')
      const opts = this.settings()
      try {
        const { width, height } = this.canvas.getBoundingClientRect()
        const result = await identify(
          fieldSketch(this.ink, width, height),
          opts.online,
          opts.anatomical,
          opts.scored,
        )
        if (rev !== this.revision) return
        this.showGuess(result, opts)
      } catch {
        if (rev === this.revision) {
          this.el('.msg').textContent = 'Retrying…'
          this.timer = window.setTimeout(run, 900)
        }
      } finally {
        this.el('.tag').setAttribute('aria-busy', 'false')
        this.pending = false
        this.refresh()
      }
    }
    this.timer = window.setTimeout(run, 190)
  }
  send() {
    if (!this.ink.length) return
    const { x, top, bottom, lane, width } = placement(this.ink)
    const span = Math.min(8, Math.max(bottom - top, width * this.aspect))
    if (
      !this.full &&
      !this.blocked &&
      !this.pending &&
      this.current &&
      this.launch({ ...this.current, lane, origin: x, span })
    )
      this.reset()
  }
  reset() {
    this.rival = undefined
    this.ink = []
    this.history = []
    this.pointer = -1
    this.setErase(false)
    this.changed()
  }
  status(life: number, count: number, blocked: boolean, label: string) {
    this.full = count >= 3
    this.blocked = blocked
    const fill = (key: string, str: string) => {
      const node = this.el(key)
      if (node.textContent !== str) node.textContent = str
    }
    fill('.life', '♥'.repeat(life))
    fill('.slots', '●'.repeat(count) + '○'.repeat(3 - count))
    fill('.deploy', label)
    this.refresh()
  }
}
