import { test, expect } from 'vitest'
import { recording } from '../src/review'
import { examples } from '../src/ink'
const data = {
  version: 1,
  mode: 'Battle' as const,
  ticks: 360,
  habitat: 0,
  log: [{ tick: 0, seq: 0, side: 0, species: 1, lane: 1, quality: 0.5, anatomy: 0 }],
  sketches: [['0-0', examples[1]]] as [string, (typeof examples)[number]][],
}
test('valid recorded session survives serialization', () =>
  expect(recording(JSON.parse(JSON.stringify(data)))).toEqual(data))
for (const change of [
  { version: 4 },
  { mode: 'new mode' },
  { habitat: 42 },
  { ticks: Infinity },
  { ticks: -1 },
  { log: [...data.log, ...data.log] },
  { sketches: [['0-0', []]] },
  { log: [{ ...data.log[0], tick: 500 }] },
]) {
  test('invalid replay ' + JSON.stringify(change), () =>
    expect(() => recording({ ...data, ...change } as typeof data)).toThrow(),
  )
}
test('pre-three-heart matches can still play through a fourth deployment', () => {
  const log = Array.from({ length: 4 }, (_, seq) => ({ ...data.log[0], tick: 400 * seq, seq }))
  for (const version of [1, 2]) expect(recording({ ...data, version, log, ticks: 1600 }).log).toHaveLength(4)
  expect(() => recording({ ...data, version: 3, log, ticks: 1600 })).toThrow()
})
