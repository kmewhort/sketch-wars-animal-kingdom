import { clamp, roster, chapters, byName, counters } from './content.ts'
export type Mode = 'Battle' | 'Expedition' | 'Duel'
export interface Order {
  side: number
  species: number
  lane: number
  // Fraction across this player's half, measured left to right.
  // Omitted in older recordings and fixed-position practice matches.
  origin?: number
  span?: number
  quality: number
  anatomy: number
  seq: number
}
export type LogEntry = Order & { tick: number }
// Keep the reach advantage of longer attacks while closing to melee distance.
export const meleeRange = (species: number) => Math.round(160 + roster[species].reach * 0.54)
export const SETTLE = 7
export const RATE = 30,
  WIDTH = 10000,
  GAP = 1500
export function stats(o: Order, habitat: number) {
  const s = roster[o.species],
    q = clamp(o.quality) * 4,
    i = Math.min(3, Math.floor(q))
  const lerp = (v: number[]) => v[i] + (v[i + 1] - v[i]) * (q - i)
  const anatomy = clamp(o.anatomy, -0.1, 0.1)
  return {
    max: Math.round(s.hp * lerp([0.75, 0.9, 1, 1.2, 1.4]) * (s.name === 'Turtle' ? 1 + anatomy : 1)),
    power: Math.round(s.power * lerp([0.9, 0.95, 1, 1.1, 1.15])),
    speed: Math.round(
      s.speed * (s.home === habitat ? 1.05 : 1) * (['winged', 'leaper'].includes(s.trait) ? 1 + anatomy : 1),
    ),
  }
}
function actor(o: Order, id: number, tick: number, habitat: number) {
  const attr = stats(o, habitat)
  return {
    ...o,
    ...attr,
    id,
    born: tick,
    x: o.origin === undefined ? (o.side ? WIDTH : 0) : Math.round(((o.side + o.origin) * WIDTH) / 2),
    y: Math.round(o.lane * GAP),
    hp: attr.max,
    target: 0,
    wind: 0,
    cool: 0,
    attacks: 0,
    poison: 0,
    inkedUntil: 0,
    slow: 0,
    hit: -100,
    strike: -100,
    struck: 0,
    guard: true,
  }
}
export type Actor = ReturnType<typeof actor>
export type Event = {
  kind: 'spawn' | 'hit' | 'out' | 'breach' | 'round' | 'end'
  actor?: Actor
  amount?: number
  label?: string
}
const dist = (a: Actor, b: Actor) => Math.hypot(a.x - b.x, a.y - b.y)
const dir = (a: Actor) => (a.side ? -1 : 1)
export class Game {
  mode: Mode
  habitat: number
  tick = 0
  next = 1
  units: Actor[] = []
  life = [3, 3]
  winner = -1
  last = [-1, -1]
  log: LogEntry[] = []
  events: Event[] = []
  flag = 0
  phase: 'draw' | 'fight' | 'rest' = 'draw'
  until = 300
  ready: (Order | null)[] = [null, null]
  legacy: boolean
  constructor(mode: Mode = 'Battle', habitat = 0, legacy = false) {
    this.legacy = legacy
    this.mode = mode
    this.habitat = habitat
  }
  count(side: number) {
    return this.units.filter((a) => a.side === side).length
  }
  submit(o: Order) {
    if (
      this.winner !== -1 ||
      ![0, 1].includes(o.side) ||
      (o.origin !== undefined && (!Number.isFinite(o.origin) || o.origin < 0 || o.origin > 1)) ||
      (o.span !== undefined && (!Number.isFinite(o.span) || o.span < 0 || o.span > 8)) ||
      !Number.isFinite(o.lane) ||
      o.lane < 0 ||
      o.lane > 2 ||
      !Number.isInteger(o.species) ||
      !roster[o.species] ||
      !Number.isSafeInteger(o.seq) ||
      o.seq <= this.last[o.side] ||
      ![o.quality, o.anatomy].every(Number.isFinite)
    )
      return false
    if (this.mode === 'Duel' ? this.phase !== 'draw' || this.ready[o.side] : this.count(o.side) >= 3)
      return false
    this.last[o.side] = o.seq
    this.log.push({ ...o, tick: this.tick })
    if (this.mode === 'Duel') this.ready[o.side] = { ...o, lane: 1, origin: undefined, span: undefined }
    else this.spawn(o)
    return true
  }
  spawn(o: Order) {
    const a = actor(o, this.next++, this.tick, this.habitat)
    if (this.mode === 'Duel') a.x = WIDTH / 2 - dir(a) * 1750
    this.units.push(a)
    this.events.push({ kind: 'spawn', actor: a })
  }
  round(side: number) {
    if (side >= 0) this.flag += side === 0 ? 1 : -1
    const score = Math.abs(this.flag) >= 2
    if (score) {
      this.life[1 - side]--
      this.flag = 0
    }
    this.events.push({
      kind: 'round',
      label: side < 0 ? 'Even clash' : (side ? 'Coral' : 'Teal') + (score ? ' breached!' : ' takes ground'),
    })
    this.phase = 'rest'
    this.until = this.tick + 50
    this.units = []
    this.ready = [null, null]
    this.finish()
  }
  finish() {
    if (Math.min(...this.life) > 0) return
    this.winner = this.life[0] === this.life[1] ? 2 : this.life[0] > 0 ? 0 : 1
    this.events.push({ kind: 'end' })
  }
  step() {
    if (this.winner !== -1) return
    this.tick++
    if (this.mode === 'Duel' && this.phase !== 'fight') {
      if (this.phase === 'rest') {
        if (this.tick >= this.until) {
          this.phase = 'draw'
          this.until = this.tick + 300
        }
        return
      }
      if (this.tick < this.until && !this.ready.every(Boolean)) return
      if (!this.ready.every(Boolean)) {
        this.round(this.ready.findIndex(Boolean))
        return
      }
      for (const o of this.ready) this.spawn(o!)
      this.phase = 'fight'
    }
    // All actors plan from the same positions. Nearest blocker in-band wins.
    const active = this.units.filter((a) => a.origin === undefined || this.tick - a.born > SETTLE)
    const intents = active.map((a) => {
      const s = roster[a.species],
        enemies = active.filter((b) => b.side !== a.side)
      const reach = this.legacy ? s.reach : meleeRange(a.species)
      const lock = enemies.find((b) => a.target === b.id && dist(a, b) <= reach + 300)
      const blockers = enemies.filter((b) => Math.abs(a.y - b.y) < GAP * 0.64 && (b.x - a.x) * dir(a) > -500)
      const assists = enemies.filter(
        (b) => s.trait !== 'runner' && dist(a, b) < 1830 && Math.abs(b.y - a.y) <= GAP * 1.12,
      )
      const t =
        lock ??
        (blockers.length ? blockers : assists).sort((b, c) => dist(a, b) - dist(a, c) || b.id - c.id)[0]
      if (a.target !== (t?.id ?? 0)) a.wind = 0
      a.target = t?.id ?? 0
      const near = t && dist(a, t) <= reach
      let speed = a.speed * (a.slow > this.tick ? 0.55 : 1)
      if (s.trait === 'runner' && (this.tick - a.born) % 100 < 28) speed *= 1.55
      const dx = t ? t.x - a.x : dir(a) * WIDTH,
        dy = t ? t.y - a.y : a.lane * GAP - a.y
      const k = near || a.wind ? 0 : speed / Math.max(1, Math.hypot(dx, dy))
      return { a, t, x: a.x + Math.sign(dx) * Math.round(Math.abs(dx) * k), y: a.y + Math.round(dy * k) }
    })
    const hits: { a: Actor; b: Actor; n: number; label: string; push?: number }[] = []
    for (const { a, x, y } of intents) {
      a.x = x
      a.y = y
    }
    for (const { a, t } of intents) {
      if (a.poison >= this.tick && this.tick % 15 === 0) hits.push({ a, b: a, n: 4, label: 'Venom' })
      if (a.cool > 0) {
        a.cool--
        continue
      }
      const s = roster[a.species]
      if (!t || dist(a, t) > (this.legacy ? s.reach : meleeRange(a.species)) + 50) {
        a.wind = 0
        continue
      }
      if (!a.wind) {
        a.wind = 7
        continue
      }
      if (--a.wind) continue
      const d = roster[t.species],
        special = s.prey.includes(d.name)
      let mult = special ? 1.55 : d.prey.includes(s.name) ? 0.66 : 1
      const first = a.attacks++ === 0
      if ((first && ['Lion', 'Eagle'].includes(s.name)) || (s.name === 'Tiger' && a.attacks % 3 === 0))
        mult *= 1.35
      if (s.name === 'Bee') mult *= 1.15
      if (first && s.name === 'Cat') mult *= 2
      if (first && s.name === 'Pig') mult *= 1.4
      if (s.name === 'Shark' && t.hp * 2 < t.max) mult *= 1.55
      if (a.inkedUntil > this.tick) mult *= 0.72
      if (d.trait === 'armoured' && !special) mult *= 0.86
      let label = s.move + (special ? '!' : '')
      if (t.guard && ['Turtle', 'Mongoose', 'Butterfly', 'Snail'].includes(d.name)) {
        t.guard = false
        mult *= d.trait === 'armoured' ? 0.2 : 0
        label = d.move
      }

      const push =
        mult &&
        ((s.name === 'Whale' && a.attacks % 2 === 0) ||
          (s.name === 'Elephant' && first) ||
          (s.name === 'Rhino' && a.attacks % 3 === 1))
          ? 420
          : 0
      const n = Math.round(a.power * Math.min(2, mult))
      hits.push({ a, b: t, n, label, push })
      if (d.trait === 'spiked' && s.reach <= 1220 && n)
        hits.push({ a: t, b: a, n: Math.ceil(n * 0.32), label: 'Quills' })
      a.struck = t.id
      a.strike = this.tick
      a.cool = s.period - 8 + (a.slow > this.tick ? 8 : 0)
    }
    for (const { a, b, n, label, push } of hits) {
      if (a !== b && n > 0 && label !== 'Quills') {
        const source = roster[a.species].name,
          defender = roster[b.species].name
        if (source === 'Snake' && defender !== 'Mongoose') b.poison = this.tick + 64
        if (['Spider', 'Fish', 'Crab'].includes(source) && roster[b.species].trait !== 'armoured')
          b.slow = this.tick + 48
        if (source === 'Octopus') b.inkedUntil = this.tick + 45
        if (source === 'Bat' && a.attacks % 3 === 0) {
          b.wind = 0
          b.cool += 9
        }
      }
      b.hp = Math.max(0, b.hp - n)
      b.hit = this.tick
      if (push) b.x = clamp(b.x + dir(a) * push, 0, WIDTH)
      this.events.push({ kind: 'hit', actor: b, amount: n, label })
    }
    this.units = this.units.filter((a) => {
      if (a.hp <= 0) {
        this.events.push({ kind: 'out', actor: a })
        return false
      }
      if (this.mode !== 'Duel' && (a.side ? a.x <= 0 : a.x >= WIDTH)) {
        this.life[1 - a.side] = Math.max(0, this.life[1 - a.side] - 1)
        this.events.push({ kind: 'breach', actor: a })
        return false
      }
      return true
    })
    if (this.mode === 'Duel' && this.units.length < 2) this.round(this.units[0]?.side ?? -1)
    else this.finish()
  }
}
export function bot(game: Game, level: number) {
  const c = chapters[level],
    i = game.last[1] + 1
  const threat = game.units.filter((a) => a.side === 0).sort((a, b) => b.x - a.x)[0]
  const answer = threat && counters(threat.species)[0]
  const species =
    level === 3 && answer && i % 2 ? roster.indexOf(answer) : byName(c.order[i % c.order.length])
  return {
    side: 1,
    species,
    quality: 0.41 + level * 0.06,
    anatomy: 0,
    seq: i,
    origin: 0.5,
    lane: threat && level >= 2 ? clamp(threat.y / GAP, 0.58, 1.86) : [1.22, 0.58, 1.86][i % 3],
  }
}
export function replay(mode: Mode, habitat: number, log: LogEntry[], ticks: number) {
  const g = new Game(mode, habitat)
  let index = 0
  for (let t = 0; t <= ticks; t++) {
    while (log[index]?.tick === t) {
      const { tick, ...order } = log[index++]
      g.submit(order)
    }
    if (t < ticks) g.step()
    g.events.length = 0
  }
  return g
}
