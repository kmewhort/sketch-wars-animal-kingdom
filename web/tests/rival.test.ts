import { test, expect } from 'vitest'
import { Game } from '../../packages/sim/game.ts'
import { chapters } from '../../packages/sim/content.ts'
import { examples } from '../src/ink'
import { Rival, rivalInk } from '../src/rival'
import { placement } from '../src/field'

test.each(chapters.map((c, i) => [i, c.delay]))(
  'chapter %i draws before deploying on tick %i',
  (level, delay) => {
    const rival = new Rival(),
      game = new Game('Expedition')
    rival.step(game, level)
    const first = { ...rival.order }
    game.step()
    game.submit({ side: 0, lane: 2, species: 5, seq: 0, quality: 0.5, anatomy: 0 })
    while (game.tick < delay - 1) {
      rival.step(game, level)
      expect(rival.order).toEqual(first)
      game.step()
    }
    expect(rival.progress).toBe(1)
    expect(game.count(1)).toBe(0)
    rival.step(game, level)
    expect(game.log.at(-1)).toMatchObject(first)
    expect(rival.order).toBeUndefined()
  },
)
test('a busy field keeps the completed drawing until a slot opens', () => {
  const game = new Game('Expedition'),
    rival = new Rival()
  for (let seq = 0; seq < 3; seq++)
    game.submit({ species: 0, seq, lane: 1, side: 1, quality: 0.5, anatomy: 0 })
  rival.step(game, 0)
  const order = rival.order!
  game.tick = 300
  rival.step(game, 0)
  expect(rival.progress).toBe(1)
  expect(rival.order).toBe(order)
  game.units.pop()
  rival.step(game, 0)
  expect(game.log.at(-1)).toMatchObject(order)
  expect(rival.order).toBeUndefined()
})
test.each([0, 1, 2])('rival strokes grow in place at position %i', (lane) => {
  for (const ink of examples) {
    const draw = (t: number) => rivalInk(ink, t, lane, 350, 690)
    const full = draw(1),
      half = draw(0.5)
    expect(draw(0)).toEqual([])
    expect(half.flat().length).toBeLessThan(full.flat().length)
    expect(half.flat()).toEqual(full.flat().slice(0, half.flat().length))
    expect(full.flat()).toHaveLength(ink.flat().length)
    expect(placement(full).lane).toBe(lane)
  }
})
