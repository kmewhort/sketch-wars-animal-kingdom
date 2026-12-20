import { expect, test } from 'vitest'
import { chapters } from '../../packages/sim/content.ts'
import { Expedition } from '../src/expedition'

test('three choices advance one place per distinct win', () => {
  const run = new Expedition()
  expect(run.open).toEqual([0, 1, 2])
  run.cleared.add(2)
  expect(run.open).toEqual([0, 1, 3])
  expect(run.next(2)).toBe(3)
  run.cleared.add(2)
  expect(run.open).toEqual([0, 1, 3])
  run.cleared.add(0)
  expect(new Expedition([...run.cleared]).open).toEqual([1, 3, 4])
})
test('old saves retain wins and open up to three more chapters', () => {
  const run = new Expedition(4)
  expect([...run.cleared]).toEqual([0, 1, 2, 3])
  expect(run.open).toEqual([4, 5, 6])
})
test('next skips cleared chapters and wraps to earlier unfinished ones', () => {
  const run = new Expedition(chapters.length - 3)
  const last = chapters.length - 1
  run.cleared.add(last)
  expect(run.next(last)).toBe(last - 2)
  run.cleared.add(last - 2)
  expect(run.next(last - 2)).toBe(last - 1)
  run.cleared.add(last - 1)
  expect(run.open).toEqual([])
  expect(run.next(last)).toBeUndefined()
})
test('invalid entries cannot unlock extra choices', () => {
  expect(new Expedition([2, 2, -1, 999, '0']).open).toEqual([0, 1, 3])
})
