import { describe, test, expect } from 'vitest'
import { analyze, anatomy, examples, fit, valid, quality, predictions } from '../src/ink'
import { roster } from '../../packages/sim/content.ts'
describe('Illustrations and shape analysis', () => {
  roster.forEach((s, i) =>
    test(s.name + ' fits inside its texture, survives transformations and ranks near itself', () => {
      const original = examples[i]
      expect(valid(original)).toBe(true)
      const fitted = fit(original)
      const transformed = fit(
        original.map((line) => line.map((p) => ({ ...p, x: p.x * 2 + 16, y: p.y * 2 - 8 }))),
      )
      expect(fitted.flat().every((p) => p.x >= 31 && p.y >= 31 && p.x <= 225 && p.y <= 225)).toBe(true)
      expect(Math.max(...fitted.flat().map((p, j) => Math.abs(p.x - transformed.flat()[j].x)))).toBeLessThan(
        0.001,
      )
      const a = analyze(original)
      expect(a.rank.slice(0, 3)).toContain(i)
      expect(analyze([...original, ...original]).detail).toBe(a.detail)
      const split = original.flatMap((line) => {
        const j = Math.floor(line.length / 2)
        return [line.slice(0, j + 1), line.slice(j)]
      })
      expect(analyze(split).detail).toBe(a.detail)
      expect(Math.abs(anatomy(original, i))).toBeLessThanOrEqual(0.1)
    }),
  )
  test.each(
    [
      null,
      {},
      [],
      [[]],
      [[null]],
      [[{ x: NaN, y: 2, t: 0 }]],
      [[{ x: 0, y: 0 }]],
      [[{ x: 1000, y: 0, t: 0 }]],
    ].map((input) => ({ input })),
  )('rejects malformed input $input', ({ input }) => expect(valid(input as any)).toBe(false))
  test('bounds untrusted strokes', () => expect(valid([Array(5001).fill({ x: 1, y: 2, t: 0 })])).toBe(false))
  test('unsupported words do not give confidence to roster animals', () =>
    expect(predictions([['apple', 1]]).every((v) => !v)).toBe(true))
  test('maps known aliases without renormalizing', () =>
    expect(
      predictions([
        ['sea turtle', 0.61],
        ['tree', 0.39],
      ])[2],
    ).toBe(0.61))
  test('unrecognizable hatching cannot earn bonus health', () => expect(quality(0, 1)).toBe(0))
  test('quality responds more to confidence than detail', () =>
    expect(quality(1, 0.3)).toBeGreaterThan(quality(0.5, 1)))
  test('a single line cannot supply anatomy', () => expect(anatomy([examples[0][0]], 0)).toBe(0))
})
