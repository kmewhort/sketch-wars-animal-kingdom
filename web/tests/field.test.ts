import { test, expect } from 'vitest'
import { fieldSketch, placement, reframe } from '../src/field'
import { Game, GAP } from '../../packages/sim/game.ts'
const line = (y: number) => [
  [
    { x: 80, y: 256 * y - 8, t: 1 },
    { x: 112, y: 256 * y + 8, t: 2 },
  ],
]
test.each([
  [0.05, 0.1],
  [0.2, 0.4],
  [0.37, 0.74],
  [0.54, 1.08],
  [0.71, 1.42],
  [0.88, 1.76],
  [1, 2],
])('bottom %f maps to position %f', (y, lane) => {
  const ink = line(y - 8 / 256)
  ink[0].push(...Array(4).fill(ink[0][0]))
  expect(placement(ink).lane).toBe(lane)
  const g = new Game()
  expect(g.submit({ lane, seq: 0, side: 0, species: 0, quality: 0.6, anatomy: 0 })).toBe(true)
  expect(g.units[0].y).toBe(lane * GAP)
})
test.each([Infinity, -0.1, 2.01, NaN])('rejects out of field position %f', (lane) => {
  expect(new Game().submit({ lane, seq: 0, side: 0, species: 0, quality: 0.6, anatomy: 0 })).toBe(false)
})
test('rotation keeps the sketch recognizable and in position', () => {
  const ink = line(0.37)
  const rotated = reframe(ink, 2, 0.5)
  expect(fieldSketch(rotated, 300, 600)).toEqual(fieldSketch(ink, 600, 300))
  expect(reframe(rotated, 0.5, 2)).toEqual(ink)
  expect(placement(rotated).lane).toBeCloseTo(placement(ink).lane, 3)
})

test.each([0, 1])('side %i starts where the sketch stood and then advances', (side) => {
  const g = new Game()
  const lane = 1.2,
    origin = 0.64
  g.submit({ side, seq: 0, lane, origin, quality: 0.5, species: 1, anatomy: 0 })
  const a = g.units[0]
  const x = (side + origin) * 5000
  for (let i = 0; i < 7; i++) g.step()
  expect(a.x).toBeCloseTo(x)
  expect(a.y).toBe(1800)
  g.step()
  expect((a.x - x) * (side ? -1 : 1)).toBeGreaterThan(0)
})
test.each([NaN, -0.1, 1.01, Infinity])('cannot deploy outside own half at %f', (origin) => {
  expect(new Game().submit({ side: 0, seq: 0, lane: 1, origin, quality: 0.5, species: 1, anatomy: 0 })).toBe(
    false,
  )
})
