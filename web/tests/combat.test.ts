import { expect, test } from 'vitest'
import { Game, meleeRange } from '../../packages/sim/game.ts'
import { byName, roster } from '../../packages/sim/content.ts'
import { arrange, flex, forms, motion } from '../src/render/combat'
import { contact } from '../src/render/strikes'

function encounter(names: string[], legacy = false) {
  const g = new Game('Battle', 0, legacy)
  names.forEach((name, side) =>
    g.submit({ side, seq: 0, lane: 1, quality: 0.5, anatomy: 0, species: byName(name) }),
  )
  return g
}
test('all 50 species have sized combat profiles and shorter attack distances', () => {
  expect(forms).toHaveLength(roster.length)
  for (const [i, form] of forms.entries()) {
    expect(form.size).toBeGreaterThan(100)
    expect(meleeRange(i)).toBeLessThan(roster[i].reach)
  }
  expect(forms[byName('Elephant')].size).toBeGreaterThan(2 * forms[byName('Ant')].size)
})
test.each([
  [850, 1800],
  [1400, 820],
  [2400, 820],
])('a pair closes on the screen at %i by %i', (w, h) => {
  const g = encounter(['Ant', 'Elephant'])
  const [a, b] = g.units
  Object.assign(a, { x: 4350, y: 1370, target: b.id })
  Object.assign(b, { x: 5100, y: 1660, target: a.id })
  const [p, q] = arrange(g.units, new Map(), 100, false, { w, h })
  expect(q.x - p.x - p.halfW - q.halfW).toBeLessThan(10)
  expect(Math.abs(p.foot - q.foot)).toBeLessThanOrEqual(14)
})
test('the jaws open during anticipation, snap on damage, then recover', () => {
  const g = encounter(['Crocodile', 'Crocodile'])
  const [a, b] = g.units
  for (let t = 0; t < 400 && a.wind !== 4; t++) g.step()
  const m = motion(a, g.tick, false)
  expect(m.open).toBeGreaterThan(0.8)
  expect(b.hp).toBe(b.max)
  const point = { x: 205, y: 176 }
  expect(flex(point, point, 1, 220, m).y).toBeGreaterThan(point.y)
  for (let k = 0; k < 4; k++) g.step()
  expect(a.strike).toBe(g.tick)
  expect(a.struck).toBe(b.id)
  expect(b.hp).toBeLessThan(b.max)
  expect(motion(a, g.tick, false)).toMatchObject({ thrust: 1, open: 0 })
  expect(motion(b, g.tick + 2, false).recoil).toBe(1)
  expect(motion(b, g.tick + 2, true).recoil).toBe(0)
  expect(motion(a, g.tick + 10, false).thrust).toBe(0)
})
test('contact uses the defender’s visible outline', () => {
  const g = encounter(['Cat', 'Dog'])
  const [p, q] = arrange(g.units, new Map(), 80, false)
  const edge = { x: q.x - 40, y: q.y }
  q.image = { outlinePoints: [{ x: q.x + 50, y: q.y }, edge] } as typeof q.image
  expect(contact(p, q)).toBe(edge)
})
test('legacy replays attack from the original range', () => {
  const ticks = [true, false].map((legacy) => {
    const game = encounter(['Frog', 'Frog'], legacy)
    while (game.tick < 500 && !game.units[0].attacks) game.step()
    return game.tick
  })
  expect(ticks[1]).toBeGreaterThan(ticks[0])
})
