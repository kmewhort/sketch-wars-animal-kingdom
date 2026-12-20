import { test, expect } from 'vitest'
import { Game } from '../../packages/sim/game.ts'
import { byName } from '../../packages/sim/content.ts'
import { fit, examples } from '../src/ink'
import { gait, walkingLegs, beeFacing, beePose, rate } from '../src/render/gait'
import { motion } from '../src/render/combat'

test.each(['Battle', 'Expedition', 'Duel'] as const)('%s starts with three hearts', (mode) => {
  expect(new Game(mode).life).toEqual([3, 3])
})
test('the spider lifts four alternating feet, then swaps, keeping the body still', () => {
  const lines = fit(examples[byName('Spider')])
  const legs = walkingLegs('Spider', lines)
  expect(legs).toHaveLength(8)
  const points = [...legs.map((l) => l.toe), ...legs.map((l) => l.hip), ...lines[0]]
  const walk = gait('Spider', lines, points)!
  const lifted = (t: number) => points.map((p, i) => walk(p, i, t).y < p.y - 1)
  const a = lifted(0.25 / 2.9),
    b = lifted(0.75 / 2.9)
  expect(a.filter(Boolean)).toHaveLength(4)
  expect(b.filter(Boolean)).toHaveLength(4)
  for (let i = 0; i < 8; i++) {
    expect(a[i]).not.toBe(b[i])
    expect(a[i]).not.toBe(a[i ^ 1])
    if (i < 6) expect(a[i]).not.toBe(a[i + 2])
  }
  for (let i = 8; i < points.length; i++) expect(walk(points[i], i, 0.14)).toEqual(points[i])
})
test.each(['Ant', 'Scorpion', 'Crab', 'Lobster'])('%s has independently bound legs', (name) => {
  expect(walkingLegs(name, fit(examples[byName(name)])).length).toBeGreaterThanOrEqual(3)
})
test('a bee turns its stinger toward the target on impact then rights itself', () => {
  const g = new Game()
  g.submit({ seq: 0, side: 0, lane: 1, species: byName('Bee'), quality: 1, anatomy: 0 })
  const a = g.units[0]
  const lines = fit(examples[a.species])
  for (const face of [1, -1]) {
    const ink = lines.map((l) => l.map((p) => ({ ...p, x: 128 + face * (p.x - 128) })))
    expect(beeFacing(ink)).toBe(face)
    const tip = { x: 128 - face * 96, y: 161 }
    const x = (wind: number, age: number, reduced = false) => {
      const m = motion({ ...a, wind, strike: 10 }, 10 + age, reduced)
      return (beePose(tip, face, 1, m.turn).x - 128) * face
    }
    expect(x(7, 20)).toBeLessThan(-90)
    expect(x(2, 20)).toBeGreaterThan(80)
    expect(x(0, 0)).toBeGreaterThan(80)
    expect(x(0, 0, true)).toBeLessThan(-90)
    expect(x(0, 11)).toBeLessThan(-90)
  }
})
test('smaller walkers take faster steps', () => expect(rate('Mouse')).toBeGreaterThan(rate('Elephant')))
