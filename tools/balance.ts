import { fight } from '../packages/sim/matchup.ts'
import { roster, habitats } from '../packages/sim/content.ts'
import { Game } from '../packages/sim/game.ts'
import { writeFileSync, mkdirSync } from 'node:fs'

// Lists every measured directed win, including those without an explicit trait bonus.
const graph: Record<string, Record<string, string[]>> = {}
for (const [h, name] of habitats.entries()) {
  graph[name] = {}
  console.log(name)
  for (const [i, s] of roster.entries()) {
    const results = roster.map((_, j) => fight(i, j, h).side)
    const wins = roster.filter((_, j) => results[j] === 0).map((s) => s.name)
    graph[name][s.name] = wins
    const mismatch = s.prey.filter((p) => !wins.includes(p))
    if (mismatch.length || results.includes(3)) process.exitCode = 1
    console.log(
      s.name.padEnd(12),
      results.map((k) => 'WLT?'[k]).join(''),
      wins.length,
      'missing:',
      ...mismatch,
    )
  }
}
mkdirSync('reports', { recursive: true })
writeFileSync('reports/counters.json', JSON.stringify(graph, null, 2))

// Repeat a 3-unit attack against 3 preselected answers, varying only formation and head start.
for (const headStart of [0, 90, 180])
  for (const formation of ['split', 'focus', 'flank']) {
    let wins = 0,
      losses = 0,
      ties = 0
    for (const h of habitats.keys())
      for (const [id, s] of roster.entries()) {
        const g = new Game('Battle', h)
        const counters = roster.map((a, i) => (a.prey.includes(s.name) ? i : -1)).filter((i) => i >= 0)
        for (const side of [0, 1]) {
          for (let n = 0; n < 3; n++)
            g.submit({
              side,
              species: side ? counters[n % counters.length] : id,
              lane: formation === 'focus' ? 1 : formation === 'flank' ? (side ? 2 : 0) : n,
              seq: n,
              quality: 0.5,
              anatomy: 0,
            })
          if (!side) for (let t = 0; t < headStart; t++) g.step()
        }
        // The third breach ends a match even if the other team is still advancing.
        while (g.winner < 0 && g.units.length && g.tick < 1800) g.step()
        if (g.winner < 0 && g.units.length) throw Error('Stalled scenario ' + s.name)
        if (g.life[1] > g.life[0]) wins++
        else if (g.life[1] < g.life[0]) losses++
        else ties++
      }
    console.log(formation, headStart / 30 + 's head start', {
      defenderWins: wins,
      defenderLosses: losses,
      ties,
    })
  }
