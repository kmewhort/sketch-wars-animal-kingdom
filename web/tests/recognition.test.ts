import { afterEach, test, vi, expect } from 'vitest'
import { identify, percent } from '../src/pad'
import { examples } from '../src/ink'
function read(rows: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => rows })),
  )
}
afterEach(() => vi.unstubAllGlobals())
test('no second-choice launch after an unsupported guess', async () => {
  read([
    ['crown', 0.52],
    ['lion', 0.48],
  ])
  expect((await identify(examples[7], true, true, true)).pick).toBeNull()
})
test('a blank response preserves unknown state', async () => {
  read([])
  expect((await identify(examples[1], true, false, true)).pick).toBeNull()
})
test('manual scoring opt-out still enforces recognition', async () => {
  read([['bee', 0.19]])
  expect((await identify(examples[1], true, false, false)).pick).toBeNull()
})
test('an offline sketch does not contact a server', async () => {
  read([])
  expect((await identify(examples[1], false, false, true)).pick?.species).toEqual(1)
  expect(fetch).not.toHaveBeenCalled()
})
test('reader failure does not silently assign a different fighter', async () => {
  read(null)
  await expect(identify(examples[1], true, false, true)).rejects.toThrow()
})
test('recognition scores affect quality, not species identity', async () => {
  read([['bee', 0.4]])
  const low = await identify(examples[1], true, false, true)
  read([['bee', 0.95]])
  const high = await identify(examples[1], true, false, true)
  expect(high.pick?.species).toEqual(low.pick?.species)
  expect(high.pick!.quality).toBeGreaterThan(low.pick!.quality)
})
test('several weaker labels for the same animal cannot displace a supported winner', async () => {
  read([
    ['frog', 0.37],
    ['bee', 0.32],
    ['bumblebee', 0.31],
  ])
  expect((await identify(examples[0], true, false, true)).pick?.species).toBe(0)
})

test.each([0.21999, 0.22, 0.45])('confidence %f gives a preview across the launch boundary', async (r) => {
  read([['frog', r]])
  const result = await identify(examples[0], true, false, true)
  expect(result.name).toBe('Frog')
  expect(result.preview?.species).toBe(0)
  expect(!!result.pick).toBe(r >= 0.22)
  expect(result.preview?.quality).toBeCloseTo(r * (0.6 + 0.4 * result.detail))
})
test('an unsupported winner never gets the stats of a weaker animal', async () => {
  read([
    ['tree', 0.6],
    ['frog', 0.4],
  ])
  expect(await identify(examples[0], true, false, true)).toMatchObject({
    name: 'Tree',
    r: 0.6,
    preview: null,
    pick: null,
  })
})
test('rounding cannot turn a near miss into a visible pass', () => {
  expect(percent(0.21999, true)).toBe('21%')
  expect(percent(0.22, true)).toBe('22%')
  expect(percent(0.38999, false)).toBe('38%')
  expect(percent(0.39, false)).toBe('39%')
})
