import { Game, type LogEntry, type Mode } from '../../packages/sim/game.ts'
import { roster, habitats } from '../../packages/sim/content.ts'
import { examples, valid, type Ink } from './ink'
import { Scene, caption } from './scene'
type Recording = {
  version: number
  mode: Mode
  habitat: number
  ticks: number
  log: LogEntry[]
  sketches: [string, Ink][]
}
function replayGame(data: Recording) {
  const game = new Game(data.mode, data.habitat, data.version === 1)
  if (data.version < 3 && data.mode !== 'Duel') game.life = [5, 5]
  return game
}
export function recording(data: Recording) {
  if (
    !data ||
    ![1, 2, 3].includes(data.version) ||
    !['Battle', 'Expedition', 'Duel'].includes(data.mode) ||
    !Number.isInteger(data.habitat) ||
    !habitats[data.habitat] ||
    !Number.isInteger(data.ticks) ||
    data.ticks < 1 ||
    data.ticks > 108000 ||
    !Array.isArray(data.log) ||
    data.log.length > 1000 ||
    !Array.isArray(data.sketches) ||
    !data.sketches.every((pair) => Array.isArray(pair) && typeof pair[0] === 'string' && valid(pair[1]))
  )
    throw Error('Invalid recording')
  const trace = replayGame(data)
  for (const entry of data.log) {
    if (!Number.isInteger(entry.tick) || entry.tick < trace.tick || entry.tick >= data.ticks)
      throw Error('Invalid order time')
    while (trace.tick < entry.tick && trace.winner < 0) {
      trace.step()
      trace.events.length = 0
    }
    if (!trace.submit(entry)) throw Error('Invalid order')
  }
  return data
}
export function review(container: HTMLElement, data: Recording, practice = false) {
  const artwork = new Map(data.sketches)
  container.innerHTML =
    '<canvas width="1000" height="820" style="max-height:55vh;object-fit:contain;background:#c5da86;border-radius:16px"></canvas><input type="range" min="0" max="' +
    data.ticks +
    '" value="0" aria-label="Replay time"><div class="row"><button id="playback">Play</button><span></span></div>'
  const slider = container.querySelector('input')!,
    c = container.querySelector('canvas')!.getContext('2d')!,
    button = container.querySelector('button')!
  if (practice) c.canvas.height = 490
  let game = replayGame(data),
    scene = new Scene(game),
    index = 0,
    playing = false
  function draw(at: number) {
    if (at < game.tick) {
      game = replayGame(data)
      scene = new Scene(game)
      index = 0
    }
    while (game.tick < at && game.winner === -1) {
      while (data.log[index]?.tick === game.tick) game.submit(data.log[index++])
      game.step()
      for (const ev of game.events) {
        if (ev.actor && ev.kind === 'spawn') {
          const a = ev.actor
          scene.attach(a, artwork.get(a.side + '-' + a.seq) ?? examples[a.species], 'Illustrated')
        } else if (ev.actor) scene.effect(ev.actor, ev.label || ev.kind, ev.kind)
        if (ev.kind === 'round') scene.art.clear()
      }
      game.events.length = 0
    }
    c.save()
    if (practice) {
      c.clearRect(0, 0, 1000, 490)
      const xs = game.units.map((a) => 80 + a.x * 0.084)
      const center = xs.length ? xs.reduce((a, x) => a + x) / xs.length : 500
      const spread = xs.length === 2 ? Math.abs(xs[1] - xs[0]) : 0
      const zoom = Math.min(1.43, 980 / (spread + 248))
      c.translate(500, 306)
      c.scale(zoom, zoom)
      c.translate(-center, -420)
    }
    scene.draw(c, 'Illustrated', false, practice)
    c.restore()
    if (!practice) caption(c, game.life.join('    ·    '), 500, 93, 48)
    const last = data.log[index - 1]
    container.querySelector('span')!.textContent =
      (game.tick / 30).toFixed(1) + ' s · ' + (last ? roster[last.species].name : data.mode)
    slider.value = String(game.tick)
  }
  let last = 0
  function next(now: number) {
    if (!container.isConnected || !container.closest('dialog')?.open || !playing) return
    if (now < last) last = now
    const ticks = Math.floor((now - last) * 0.03)
    if (ticks) {
      draw(Math.min(game.tick + ticks, data.ticks))
      last += ticks / 0.03
    }
    if (game.tick >= data.ticks || game.winner >= 0) {
      playing = false
      button.textContent = 'Replay'
      return
    }
    requestAnimationFrame(next)
  }
  slider.oninput = () => draw(Number(slider.value))
  button.onclick = () => {
    playing = !playing
    button.textContent = playing ? 'Pause' : 'Play'
    if (playing) {
      if (game.tick >= data.ticks || game.winner >= 0) draw(0)
      last = performance.now()
      requestAnimationFrame(next)
    }
  }
  draw(0)
}
