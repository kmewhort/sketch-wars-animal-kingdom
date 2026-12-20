import { stats } from '../../packages/sim/game.ts'
import { fight } from '../../packages/sim/matchup.ts'
import { roster, habitats, byName } from '../../packages/sim/content.ts'
import { review } from './review'
import { examples, type Ink } from './ink'

// A fresh simulation per comparison. No connection to pads, real orders or unlocks.
export function practice(
  root: HTMLElement,
  id: number,
  habitat: number,
  ink: Ink,
  download: (name: string, value: unknown) => void,
) {
  const s = roster[id]
  const options = (list: string[]) =>
    list.map((name, i) => '<option value="' + i + '">' + name + '</option>').join('')
  root.innerHTML =
    '<div class="matchup"><div class="row"><b>' +
    s.name +
    ' vs</b><select aria-label="Practice opponent">' +
    options(roster.map((x) => x.name)) +
    '</select><select aria-label="Practice habitat">' +
    options(habitats) +
    '</select></div><div class="quality"><label>' +
    s.name +
    '<output></output><input aria-label="Teal quality" type="range" min="0" max="100" value="50"></label><label>Opponent<output></output><input aria-label="Coral quality" type="range" min="0" max="100" value="50"></label></div><div class="preview"></div><p class="outcome" aria-live="polite"></p><div class="row"><button class="saveFight">Save replay</button><button class="back">Back to animals</button></div></div>'
  const [opponent, terrain] = root.querySelectorAll('select')
  const [left, right] = root.querySelectorAll('input')
  opponent.value = String(byName(s.prey[0]))
  terrain.value = String(habitat)
  const preview = root.querySelector<HTMLElement>('.preview')!
  const outcome = root.querySelector<HTMLElement>('.outcome')!
  const render = () => {
    const enemy = +opponent.value,
      h = +terrain.value
    const result = fight(id, enemy, h, +left.value / 100, +right.value / 100)
    root.querySelectorAll('output').forEach((out, i) => {
      const snapshot = stats(result.log[i], h)
      out.textContent =
        Math.round(result.log[i].quality * 100) + '% · ' + snapshot.max + ' HP · ' + snapshot.power + ' power'
    })
    const winner =
      id === enemy ? (result.side === 0 ? 'Teal' : 'Coral') : result.side === 0 ? s.name : roster[enemy].name
    outcome.textContent =
      (result.side === 2
        ? 'Double knockout'
        : result.side === 3
          ? 'Time limit'
          : winner + ' wins with ' + result.hp + ' HP') +
      ' · ' +
      (result.ticks / 30).toFixed(1) +
      ' s'
    const data = {
      version: 3,
      mode: 'Battle' as const,
      habitat: h,
      ticks: result.ticks,
      log: result.log,
      sketches: [
        ['0-0', ink],
        ['1-0', examples[enemy]],
      ] as [string, Ink][],
    }
    // Replace the entire preview so any prior animation loop exits.
    const panel = document.createElement('div')
    preview.replaceChildren(panel)
    review(panel, data, true)
    const slider = panel.querySelector('input')!
    slider.value = String(Math.max(1, result.ticks - 128))
    slider.dispatchEvent(new Event('input'))
    root.querySelector<HTMLButtonElement>('.saveFight')!.onclick = () =>
      download('practice-' + s.name + '-' + roster[enemy].name + '.json', data)
  }
  for (const control of [left, right, opponent, terrain]) control.onchange = render
  root.querySelector<HTMLButtonElement>('.back')!.onclick = () => root.replaceChildren()
  render()
}
