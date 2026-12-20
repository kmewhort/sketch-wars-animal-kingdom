import { arrange, pos } from './render/combat'
import { strikeFX } from './render/strikes'
import { Game, SETTLE, type Actor } from '../../packages/sim/game.ts'
import { clamp, roster } from '../../packages/sim/content.ts'
import { dark, team, ellipse, sprite, stroke, type C, type Sprite } from './render/art'
import { examples, fit, type Ink } from './ink'
import { rivalSize } from './rival'
import { post } from './pad'

export function paint(a: Sprite, ink: Ink, id: number) {
  return post('paint', { ink: fit(ink), name: roster[id].name }, 10000).then(async (data) => {
    if (!data) throw Error('No texture')
    const img = new Image()
    img.src = 'data:image/webp;base64,' + data
    await img.decode()
    a.fill(img)
  })
}
export function caption(c: C, text: string, x: number, y: number, size = 23, color = dark) {
  c.textAlign = 'center'
  c.font = size + 'px Lil'
  c.lineWidth = 6
  c.strokeStyle = '#fff9e4'
  c.lineJoin = 'round'
  c.strokeText(text, x, y)
  c.fillStyle = color
  c.fillText(text, x, y)
}
export class Scene {
  game: Game
  art = new Map<number, Sprite>()
  defeated = new Map<number, { actor: Actor; tick: number }>()
  spark: { x: number; y: number; start: number; label: string; color: string; kind: string }[] = []
  constructor(game: Game) {
    this.game = game
  }
  attach(actor: Actor, ink: Ink, look: string) {
    const a = sprite(ink, actor.species)
    this.art.set(actor.id, a)
    if (look === 'Enchanted') paint(a, ink, actor.species).catch(() => {})
  }
  effect(a: Actor, label: string, kind: string) {
    this.spark.push({ x: a.x, y: a.y, start: this.game.tick, label, color: team[a.side], kind })
    if (kind === 'out') this.defeated.set(a.id, { actor: { ...a, wind: 0 }, tick: this.game.tick })
    if (kind === 'breach') this.art.delete(a.id)
  }
  draw(c: C, look: string, reduced: boolean, practice = false, live = false) {
    const g = this.game
    let scale = 1
    let view
    if (live) {
      const field = c.canvas
      const ratio = Math.min(2, devicePixelRatio)
      const width = Math.round(field.clientWidth * ratio),
        height = Math.round(field.clientHeight * ratio)
      if (!width || !height) return
      if (field.width !== width || field.height !== height) {
        field.width = width
        field.height = height
      }
      scale = Math.min(width / 850, height / 820)
      view = { w: width / scale, h: height / scale }
    }
    c.save()
    c.scale(scale, scale)
    c.clearRect(0, 0, view?.w ?? 1000, view?.h ?? 820)
    if (!live)
      for (let i = 0; i < 3; i++) {
        if (practice && i !== 1) continue
        const y = 325 + i * 166
        c.fillStyle = '#fff3b93d'
        c.beginPath()
        c.roundRect(25, y - 58, 950, 114, 57)
        c.fill()
        c.setLineDash([8, 17])
        stroke(
          c,
          [
            { x: 48, y: y + 47 },
            { x: 952, y: y + 47 },
          ],
          '#fffbd08c',
          4,
        )
        c.setLineDash([])
        for (let s = 0; s < 2; s++) {
          const x = s ? 958 : 42
          stroke(
            c,
            [
              { x, y: y - 44 },
              { x, y: y + 34 },
            ],
            team[s],
            7,
          )
          ellipse(c, x, y - 44, 10, 10, team[s])
        }
      }
    if (g.mode === 'Duel')
      caption(
        c,
        '⚑',
        (view?.w ?? 1000) * (0.5 + g.flag * 0.29),
        view ? 55 : 189,
        48,
        g.flag === 0 ? dark : team[g.flag > 0 ? 0 : 1],
      )
    // Keep the target through the impact even on a knockout. Recover the
    // previous target only for presentation, never for simulation.
    for (const [id, ko] of this.defeated)
      if (g.tick - ko.tick >= 8 || reduced || !this.art.has(id)) {
        this.art.delete(id)
        this.defeated.delete(id)
      }
    const list = g.units.map((a) =>
      g.tick - a.strike < 7 && this.defeated.has(a.struck) ? { ...a, target: a.struck } : a,
    )
    for (const ko of this.defeated.values()) list.push(ko.actor)
    list.sort((a, b) => a.y - b.y)

    const bodies = arrange(list, this.art, g.tick, reduced, view)
    for (const body of bodies) {
      const { a, x, y: base, foot: y, size, anchored, image: art, animation } = body
      const s = roster[a.species],
        ticks = g.tick - a.born,
        elapsed = ticks / 30
      const hit = clamp(1 - (g.tick - a.hit) / 8)
      if (view && anchored && art && ticks <= SETTLE && !reduced) {
        // The actual pen lines contract around the same ground contact as the actor.
        const drawn =
          a.span !== undefined
            ? a.span * view.h
            : g.mode === 'Expedition' && a.side
              ? (rivalSize(view.w / 2, view.h) * 202) / 256
              : size
        const span = size + (drawn - size) * (1 - clamp((ticks - 1) / (SETTLE - 1))) ** 2
        c.save()
        c.translate(x, y)
        c.scale(span / 192, span / 192)
        c.translate(-128, -art.foot)
        for (const line of art.lines) stroke(c, line, '#fff9e5', 9)
        for (const line of art.lines) stroke(c, line, dark, 5)
        c.restore()
        continue
      }
      const ko = this.defeated.get(a.id)
      if (ko) c.globalAlpha = clamp((ko.tick + 8 - g.tick) / 6)
      ellipse(c, x, y, body.halfW * 0.94, size * 0.073, '#22331e40')
      if (art)
        art.draw(
          c,
          x,
          base,
          size,
          (g.tick - a.born) / 30,
          body.side,
          a.hp / a.max,
          look,
          0,
          reduced ? 0 : hit,
          elapsed,
          reduced,
          animation,
        )
      c.globalAlpha = 1
      if (a.inkedUntil > g.tick) {
        for (let k = 0; k < 12; k++) {
          const angle = k * 2.4 + (reduced ? 0 : g.tick * 0.035)
          ellipse(c, x + Math.cos(angle) * 43, base + Math.sin(angle) * 32, 8 + (k % 5), 7, '#39285e85')
        }
      }
      if (!a.guard && hit && ['Snail', 'Butterfly'].includes(s.name)) {
        c.save()
        c.strokeStyle = s.name === 'Snail' ? '#ffd25c' : '#fff6ff'
        c.lineWidth = 4
        c.beginPath()
        c.arc(x, base, 54, 0, Math.PI * 2)
        c.stroke()
        c.restore()
      }
    }
    for (const b of bodies) {
      const target = bodies.find((t) => t.a.id === b.a.target)
      if (target) strikeFX(c, b, target, reduced)
    }
    for (const { a, x, y: base, size, halfH, anchored, image: art, animation } of bodies) {
      if (!a.hp || (anchored && g.tick - a.born <= SETTLE && !reduced)) continue
      const crown = art?.outlinePoints.reduce((top, q) => Math.min(q.y, top), base - halfH) ?? base - halfH
      const top = Math.max(
        0,
        Math.min(
          crown - 23,
          base -
            halfH -
            21 -
            (art?.rig.family === 'hopper' && !reduced ? size * 0.32 * (1 - animation.stance) : 0),
        ),
      )
      const bar = clamp(size * 0.54, 62, 116)
      c.fillStyle = dark
      c.fillRect(x - bar / 2, top, bar, 12)
      c.fillStyle = team[a.side]
      c.fillRect(x - bar / 2 + 3, top + 3, ((bar - 6) * a.hp) / a.max, 6)
      if (!live) caption(c, (a.side ? '◆ ' : '● ') + roster[a.species].name, x, top - 5, 20, team[a.side])
    }
    this.spark = this.spark.filter((e) => g.tick - e.start < 31)
    for (const effect of this.spark) {
      const e = { ...effect, ...pos(effect, view) }
      const k = (g.tick - e.start) / 31
      c.globalAlpha = 1 - k * k
      if (!live) caption(c, e.label, e.x, e.y - 98 - k * 73, 26, e.color)
      if (!reduced && e.kind !== 'hit' && e.kind !== 'bonus')
        for (let j = 0; j < 24; j++) {
          const angle = j * 2.4,
            dy = Math.sin(angle),
            dx = Math.cos(angle)
          const x = e.x + dx * 110 * k,
            y = e.y - 40 + dy * 114 * k + 65 * k * k
          stroke(
            c,
            [
              { x, y },
              { x: x + dx * (16 - 10 * k), y: y + dy * (16 - 10 * k) },
            ],
            j % 2 ? e.color : dark,
            5 - 3 * k,
          )
        }
    }
    c.restore()
  }
}
export function parade(c: C) {
  const group = [
    [7, 202, 565, 235, 0],
    [0, 381, 642, 115, 0],
    [1, 290, 295, 100, 0],
    [6, 1210, 550, 284, 1],
    [3, 1061, 657, 120, 1],
    [8, 1230, 236, 146, 1],
  ].map(([id, x, y, size, side]) => ({ s: sprite(examples[id], id), x, y, size, side }))
  return (t: number, reduced: boolean) => {
    c.clearRect(0, 0, 1440, 800)
    for (const [i, a] of group.entries()) {
      if (a.y > 400) ellipse(c, a.x, a.y + a.size * 0.45, a.size * 0.51, a.size * 0.1, '#23423244')
      a.s.draw(c, a.x, a.y, a.size, t * 0.56 + i, a.side, 1, 'Illustrated', 0, 0, 2, reduced)
    }
  }
}
