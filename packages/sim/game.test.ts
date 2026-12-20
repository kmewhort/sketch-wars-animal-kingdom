import { describe, it, expect } from 'vitest'
import { Game, stats, replay, bot, WIDTH, GAP, type Order } from './game.ts'
import { byName, chapters, counters, roster, habitats } from './content.ts'
import { fight } from './matchup.ts'
const order = (side = 0, name = 'Bee', seq = 0, lane = 1): Order => ({
  side,
  species: byName(name),
  seq,
  lane,
  quality: 0.5,
  anatomy: 0,
})
function run(g: Game, n: number) {
  for (let i = 0; i < n; i++) g.step()
}
function pair(a: string, b: string) {
  const g = new Game()
  g.submit(order(0, a))
  g.submit(order(1, b))
  g.units[0].x = 4700
  g.units[1].x = 5300
  return g
}
describe('Content contract', () => {
  it('has unique labels', () => expect(new Set(roster.map((s) => s.name)).size).toBe(roster.length))
  for (const [i, s] of roster.entries()) {
    it(s.name + ' has a working kit and multiple answers', () => {
      expect(s.hp).toBeGreaterThan(0)
      expect(s.speed).toBeGreaterThan(0)
      expect(s.period).toBeGreaterThan(8)
      expect(s.reach).toBeGreaterThan(s.speed * 2)
      expect(habitats[s.home]).toBeTruthy()
      expect(counters(i).length).toBeGreaterThanOrEqual(2)
      for (const name of s.prey) {
        expect(byName(name)).toBeGreaterThanOrEqual(0)
        expect(name).not.toBe(s.name)
      }
    })
  }
  for (const [h, habitat] of habitats.entries())
    for (const [i, s] of roster.entries()) {
      it(
        habitat +
          ' · ' +
          s.name +
          ' resolves all ' +
          roster.length +
          ' pairings, with mirrored outcomes and intended counters',
        () => {
          for (const [j, t] of roster.entries()) {
            const a = fight(i, j, h),
              b = fight(j, i, h)
            expect(a.side).not.toBe(3)
            expect(a.ticks).toBe(b.ticks)
            expect(a.hp).toBe(b.hp)
            expect(a.side).toBe(b.side === 2 ? 2 : 1 - b.side)
            if (i === j) expect(a.side).toBe(2)
            if (s.prey.includes(t.name)) expect(a.side, t.name).toBe(0)
          }
        },
      )
    }
})
describe('Order validation and time', () => {
  for (const invalid of [
    { lane: 3 },
    { side: -1 },
    { seq: -1 },
    { seq: 1.5 },
    { quality: NaN },
    { anatomy: Infinity },
    { species: 99 },
  ]) {
    it('rejects ' + JSON.stringify(invalid), () => {
      const g = new Game()
      expect(g.submit({ ...order(), ...invalid })).toBe(false)
      expect(g.units).toHaveLength(0)
    })
  }
  it('deduplicates even after retirement and permits a retry of a rejected fourth order', () => {
    const g = new Game()
    for (let seq = 0; seq < 3; seq++) expect(g.submit(order(0, 'Bee', seq))).toBe(true)
    expect(g.submit(order(0, 'Bee', 3))).toBe(false)
    expect(g.count(0)).toBe(3)
    g.units[0].x = WIDTH - 1
    run(g, 30)
    expect(g.life).toEqual([3, 2])
    expect(g.submit(order(0, 'Bee', 2))).toBe(false)
    expect(g.submit(order(0, 'Bee', 3))).toBe(true)
  })
  it('resolves both final breaches on one tick, freezes time and rejects orders', () => {
    const g = new Game()
    g.life = [1, 1]
    g.submit(order(0, 'Rabbit', 1, 0))
    g.submit(order(1, 'Rabbit', 1, 2))
    run(g, 500)
    expect(g.winner).toBe(2)
    expect(g.life).toEqual([0, 0])
    const t = g.tick
    g.step()
    expect(g.tick).toBe(t)
    expect(g.submit(order(0, 'Bee', 2))).toBe(false)
  })
  it('removes a poisoned animal before it can score', () => {
    const g = new Game()
    g.submit(order())
    g.tick = 14
    Object.assign(g.units[0], { x: WIDTH - 1, hp: 3, poison: 16 })
    g.step()
    expect(g.life).toEqual([3, 3])
    expect(g.units).toHaveLength(0)
  })
  it('does not mutate the accepted snapshot when the caller edits its copy', () => {
    const o = order(),
      g = new Game()
    g.submit(o)
    o.quality = 0
    expect(g.units[0].quality).toBe(0.5)
    expect(g.log[0].quality).toBe(0.5)
  })
  it('replays a crowded battle through the same state and outcome', () => {
    const g = new Game()
    for (let tick = 0; tick < 6000 && g.winner < 0; tick++) {
      if (tick % 63 === 0)
        for (const side of [0, 1])
          g.submit({ ...order(side, 'Bee', tick, (tick % 5) % 3), species: (tick + side) % roster.length })
      g.step()
    }
    const restored = replay('Battle', 0, g.log, g.tick)
    expect(restored.units).toEqual(g.units)
    expect(restored.winner).toBe(g.winner)
    expect(restored.life).toEqual(g.life)
    expect(restored.log).toEqual(g.log)
  })
})
describe('Contact and effects', () => {
  it('does not aim across an empty lane with a runner', () => {
    const g = pair('Rabbit', 'Frog')
    g.units[0].y = 0
    g.units[0].lane = 0
    g.step()
    expect(g.units[0].target).toBe(0)
    expect(g.units[1].target).toBe(1)
  })
  it('prefers an opposing blocker to an adjacent assist', () => {
    const g = pair('Bee', 'Fish')
    g.submit(order(1, 'Lion', 1, 0))
    g.units[1].x = 7000
    g.units[2].x = 4600
    g.step()
    expect(g.units[0].target).toBe(g.units[1].id)
  })
  it('does not launch stale attacks after a target dies', () => {
    const g = pair('Snake', 'Lion')
    run(g, 4)
    g.units[1].hp = 0
    run(g, 10)
    expect(g.units[0].target).toBe(0)
    expect(g.units[0].wind).toBe(0)
  })
  it('permits an even double knockout', () => {
    const g = pair('Fish', 'Fish')
    for (const a of g.units) a.hp = 1
    run(g, 8)
    expect(g.units).toHaveLength(0)
    expect(g.events.filter((e) => e.kind === 'out')).toHaveLength(2)
  })
  it('poisons prey but spares the mongoose', () => {
    for (const enemy of ['Rabbit', 'Mongoose']) {
      const g = pair('Snake', enemy)
      run(g, 8)
      expect(g.units[1].poison > 0).toBe(enemy === 'Rabbit')
    }
  })
  it('webs slow rabbits but not turtles', () => {
    for (const name of ['Rabbit', 'Turtle']) {
      const g = pair('Spider', name)
      run(g, 8)
      expect(g.units[1].slow > 0).toBe(name === 'Rabbit')
    }
  })
  it('absorbs a first strike then drops guard', () => {
    const g = pair('Lion', 'Turtle')
    run(g, 8)
    expect(g.units[1].guard).toBe(false)
    expect(g.units[1].hp).toBeGreaterThan(g.units[1].max - 10)
  })
  it('shoves a target only on impact', () => {
    const g = pair('Elephant', 'Lion')
    run(g, 7)
    expect(g.units[1].x).toBe(5300)
    g.step()
    expect(g.units[1].x).toBe(5720)
  })
  it('keeps a survivor wounded and lets it breach once', () => {
    const g = pair('Bee', 'Elephant')
    run(g, 160)
    expect(g.units[0].hp).toBeLessThan(g.units[0].max)
    run(g, 400)
    expect(g.life).toEqual([3, 2])
  })
  it('keeps six actors in bounds and terminates contact', () => {
    const g = new Game()
    for (const side of [0, 1]) for (const lane of [0, 1, 2]) g.submit(order(side, 'Frog', lane, lane))
    expect(g.units[2].y).toBe(GAP * 2)
    run(g, 900)
    expect(g.units).toHaveLength(0)
  })
})
describe('Modes and scoring', () => {
  it('waits for ready then settles a missed deadline', () => {
    const g = new Game('Duel')
    g.submit(order())
    expect(g.submit(order(0, 'Lion', 2))).toBe(false)
    run(g, 299)
    expect(g.flag).toBe(0)
    g.step()
    expect(g.flag).toBe(1)
    expect(g.phase).toBe('rest')
    run(g, 50)
    g.submit(order(0, 'Bee', 1))
    run(g, 300)
    expect(g.life).toEqual([3, 2])
    expect(g.flag).toBe(0)
  })
  it('returns an empty duel to draw and preserves ground on a tie', () => {
    const g = new Game('Duel')
    g.flag = -1
    run(g, 350)
    expect(g.phase).toBe('draw')
    g.submit(order())
    g.submit(order(1))
    g.step()
    expect(g.phase).toBe('fight')
    run(g, 260)
    expect(g.flag).toBe(-1)
  })
  it('ends a duel on the third breach', () => {
    const g = new Game('Duel')
    for (let i = 0; i < 6; i++) {
      g.submit(order(1, 'Bee', i))
      run(g, 350)
    }
    expect(g.winner).toBe(1)
  })
  chapters.forEach((chapter, level) =>
    it(chapter.title + ' can finish without reading an unfinished drawing', () => {
      const g = new Game('Expedition', chapter.habitat)
      for (let k = 0; k < 5000 && g.winner < 0; k++) {
        if (k % chapter.delay === 0) g.submit(bot(g, level))
        g.step()
      }
      expect(g.winner).toBe(1)
    }),
  )
  it('caps bonuses and applies home speed only once', () => {
    const o = order(0, 'Turtle')
    const base = stats(o, 2)
    expect(base.max).toBe(roster[o.species].hp)
    expect(stats(o, 0).speed).toBe(Math.round(base.speed * 1.05))
    expect(stats({ ...o, quality: 2, anatomy: 5 }, 0)).toEqual(stats({ ...o, quality: 1, anatomy: 0.1 }, 0))
  })
})
