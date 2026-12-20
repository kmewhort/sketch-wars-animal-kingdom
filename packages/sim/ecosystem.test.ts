import { describe, expect, it } from 'vitest'
import { Game, replay } from './game.ts'
import { roster, byName, habitats, chapters } from './content.ts'
import { fight } from './matchup.ts'

function contact(left: string, right: string, attacks = 0) {
  const g = new Game()
  for (const [side, name] of [left, right].entries()) {
    g.submit({ side, species: byName(name), seq: 0, quality: 0.5, anatomy: 0, lane: 1 })
    Object.assign(g.units[side], { x: 4700 + 600 * side, target: 2 - side, wind: 1, attacks })
  }
  return g
}
describe('The second pack', () => {
  it('preserves the save slots of the original animals', () => {
    expect(
      roster
        .slice(0, 15)
        .map((a) => a.name)
        .join(' '),
    ).toBe(
      'Frog Bee Turtle Rabbit Snake Spider Elephant Lion Eagle Porcupine Mongoose Tiger Fish Rhino Giraffe',
    )
  })
  for (const [name, k] of [
    ['Cat', 2],
    ['Pig', 1.4],
  ] as const)
    it(name + ' only gets its opening bonus once', () => {
      for (const previous of [0, 1]) {
        const g = contact(name, 'Giraffe', previous)
        g.step()
        expect(g.units[1].max - g.units[1].hp).toBe(Math.round(g.units[0].power * (previous ? 1 : k)))
      }
    })
  it('butterfly evades once, even against venom', () => {
    const g = contact('Snake', 'Butterfly')
    g.step()
    expect(g.units[1].hp).toBe(g.units[1].max)
    expect(g.units[1].poison).toBe(0)
    Object.assign(g.units[0], { cool: 0, wind: 1 })
    g.step()
    expect(g.units[1].poison).toBeGreaterThan(g.tick)
  })
  it('snail resists a slowing attack even after guard breaks', () => {
    const g = contact('Crab', 'Snail')
    g.step()
    expect(g.units[1].guard).toBe(false)
    expect(g.units[1].slow).toBe(0)
  })
  it('crab pins an unarmoured runner', () => {
    const g = contact('Crab', 'Rabbit')
    g.step()
    expect(g.units[1].slow).toBe(49)
  })
  it('octopus ink weakens only subsequent hits and expires', () => {
    const g = contact('Octopus', 'Giraffe')
    const [octo, attacker] = g.units
    for (const tick of [0, 5, 49]) {
      g.tick = tick
      attacker.wind = 1
      attacker.cool = 0
      octo.cool = tick ? 100 : 0
      const hp = octo.hp
      g.step()
      expect(hp - octo.hp).toBe(Math.round(attacker.power * 1.55 * (tick === 5 ? 0.72 : 1)))
    }
  })
  it('whale pushes on its second impact', () => {
    const g = contact('Whale', 'Lion', 1)
    g.step()
    expect(g.units[1].x).toBe(5720)
  })
  it('shark frenzy only activates below half health', () => {
    const g = contact('Shark', 'Lion')
    g.units[1].hp = 45
    g.step()
    expect(g.units[1].hp).toBe(14)
  })
  it('bat interrupts on every third echo', () => {
    const g = contact('Bat', 'Cat', 2)
    g.step()
    expect(g.units[1].cool).toBe(roster[byName('Cat')].period - 8 + 9)
  })
  it('all expansion species can appear in the campaign', () => {
    const all = chapters.flatMap((c) => c.order)
    for (const a of roster.slice(15)) expect(all).toContain(a.name)
  })
  for (const [id, s] of roster.entries())
    it(s.name + ' practice can be replayed at uneven quality in each habitat', () => {
      for (const h of habitats.keys()) {
        const result = fight(id, byName(s.prey[0]), h, 0.3, 0.9)
        const g = replay('Battle', h, result.log, result.ticks)
        expect(g.units.length).toBeLessThan(2)
        expect(g.units[0]?.side ?? 2).toBe(result.side)
        expect(g.units[0]?.hp ?? 0).toBe(result.hp)
      }
    })
})
