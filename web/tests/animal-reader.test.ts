import { test, expect } from 'vitest'
import { features } from '../src/animal-reader'
import { examples } from '../src/ink'
test('features use the prefix scale, stroke boundaries, pen lifts and final token', () => {
  const { data, last } = features([
    [
      { x: 0, y: 0, t: 0 },
      { x: 100, y: 0, t: 16 },
    ],
    [{ x: 200, y: 100, t: 100 }],
  ])
  expect([...data.slice(0, 8)]).toEqual([0, 0, 0, 0, 0, 0, 0, 1])
  expect([...data.slice(8, 14)]).toEqual([1, 0, 1, 0, 4, 0])
  expect(data[14]).toBeCloseTo(Math.log1p(16) / 6)
  expect(data[15]).toBe(0)
  expect(data[17]).toBeCloseTo(128 / 255)
  expect(data[22]).toBeCloseTo(Math.log1p(84) / 6)
  expect(data[23]).toBe(1)
  expect(last.indexOf(1)).toBe(2)
  expect(last.reduce((x, y) => x + y)).toBe(1)
})
test('all playable guides fit the fixed WebGPU input without nonfinite coordinates', () => {
  for (const ink of examples) {
    const { data, last } = features(ink)
    expect(data.length).toBe(2000)
    expect(data.every(Number.isFinite)).toBe(true)
    expect(last.indexOf(1)).toBeGreaterThan(0)
  }
})
test('dense strokes and reversed clocks remain bounded', () => {
  const { data, last } = features([Array.from({ length: 5000 }, (_, i) => ({ x: i % 2, y: 0, t: -i }))])
  expect(last.indexOf(1)).toBe(249)
  expect(data[14]).toBe(0)
})
