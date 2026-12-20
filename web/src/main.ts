import { Expedition } from './expedition'
import { localGPU, loadGPU } from './animal-reader'
import { practice } from './practice'
import { recording, review } from './review'
import { Rival } from './rival'
import { Game, type Mode } from '../../packages/sim/game.ts'
import { roster, chapters, habitats, counters, clamp } from '../../packages/sim/content.ts'
import { examples, valid, fit, type Ink } from './ink'
import { sprite, backdrop, team, stroke } from './render/art'
import { Pad, hosted, identify, type Pick } from './pad'
import { Scene, paint, parade, caption } from './scene'
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const canvas = (id: string) => $<HTMLCanvasElement>(id)
const ctx = (id: string) => canvas(id).getContext('2d')!
const click = (id: string, fn: () => void) => ($(id).onclick = fn)
const dialog = $<HTMLDialogElement>('dialog')
const join = new URLSearchParams(location.search).get('join')
const display = parade(ctx('parade'))
let rival = new Rival()
let game = new Game(),
  scene = new Scene(game),
  playing = false,
  level = 0,
  habitat = 0,
  guest = false,
  available = '',
  paintReady = false
let settings = {
  look: 'Illustrated',
  anatomical: false,
  scored: true,
  sound: true,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  contrast: false,
}
type Book = Record<string, Ink>
let books: Book[] = [{}, {}],
  expedition = new Expedition()
try {
  const save = JSON.parse(localStorage.getItem('sw-v1') || '{}')
  Object.assign(settings, save.settings)
  books = save.books ?? books
  expedition = new Expedition(save.progress)
} catch {}
function save() {
  if (!guest && !join)
    try {
      localStorage.setItem('sw-v1', JSON.stringify({ settings, books, progress: [...expedition.cleared] }))
    } catch {}
}
document.body.classList.toggle('contrast', settings.contrast)
function landscape() {
  backdrop(canvas('land'), habitat, playing || !!join)
  $('habitat').textContent = 'Habitat · ' + habitats[habitat] + '  ↻'
}
landscape()
addEventListener('resize', landscape)
let audio: AudioContext | undefined
addEventListener('pointerdown', () => {
  if (settings.sound && window.AudioContext) {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  }
})
function beep(hz: number) {
  if (!settings.sound || !audio) return
  const osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime
  osc.type = 'triangle'
  osc.frequency.value = hz
  osc.frequency.exponentialRampToValueAtTime(hz * 0.6, t + 0.13)
  gain.gain.setValueAtTime(0.095, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(t + 0.22)
}
function modal(title: string, html: string, closable = true) {
  $('sheet').innerHTML =
    (closable ? '<button class="close" id="close" aria-label="Close">×</button>' : '') +
    '<h2>' +
    title +
    '</h2>' +
    html
  if (closable) click('close', () => dialog.close())
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  dialog.oncancel = (e) => {
    if (!closable) e.preventDefault()
  }
}
async function status() {
  if (!hosted) return
  try {
    const res = await fetch('/health', { signal: AbortSignal.timeout(1800) })
    if (!res.ok) return
    const data = await res.json()
    available = data.recognizer || ''
    paintReady = !!data.paint
  } catch {}
}
void status()
setInterval(status, 15000)
let online = false
const opts = () => ({ online, habitat, anatomical: settings.anatomical, scored: settings.scored })
let noticeUntil = 0
function note(msg: string, duration = 90) {
  $('notice').textContent = msg
  noticeUntil = game.tick + duration
}
let sock: WebSocket | undefined,
  phoneSide = -1,
  linked = [false, false],
  inflight = [false, false],
  room = ''
const send = (data: object) => {
  if (sock?.readyState === 1) sock.send(JSON.stringify(data))
}
const sketches = new Map<string, Ink>()
const pads = [0, 1].map(
  (i) =>
    new Pad($(i ? 'right' : 'left'), i, opts, (pick) => {
      if (join) {
        if (sock?.readyState !== 1 || phoneSide < 0 || inflight[0]) return false
        inflight[0] = true
        send({ lane: pick.lane, origin: pick.origin, ink: pick.ink })
        pads[0].status(3, 0, true, 'Sending…')
        return false
      }
      return !linked[i] && deploy(i, pick)
    }),
)
function deploy(side: number, p: Pick) {
  if (!playing || dialog.open || !valid(p.ink)) return false
  const seq = game.last[side] + 1
  const accepted = game.submit({
    side,
    seq,
    species: p.species,
    lane: p.lane,
    origin: p.origin,
    span: p.span,
    quality: p.quality,
    anatomy: p.anatomy,
  })
  if (!accepted) return false
  sketches.set(side + '-' + seq, p.ink)
  if (game.mode !== 'Expedition' || !side) {
    books[side][p.species] = p.ink
    save()
  }
  beep(520)
  return true
}
function buttons() {
  pads.forEach((p, i) => {
    const duel = game.mode === 'Duel',
      ai = game.mode === 'Expedition' && i === 1
    const locked = linked[i] || ai || (duel && (!!game.ready[i] || game.phase !== 'draw'))
    const count = game.count(i),
      text = linked[i]
        ? 'Phone linked'
        : ai
          ? 'Rival'
          : duel
            ? game.phase === 'draw'
              ? game.ready[i]
                ? 'Ready!'
                : 'Ready'
              : 'Clash'
            : count === 3
              ? 'Field full'
              : 'Deploy'
    p.status(game.life[i], count, locked, text)
  })
}
function start(mode: Mode, stage = 0) {
  dialog.close()
  playing = true
  online = !!(localGPU() || available)
  level = stage
  if (mode === 'Expedition') habitat = chapters[level].habitat
  landscape()
  rival = new Rival()
  game = new Game(mode, habitat)
  scene = new Scene(game)
  sketches.clear()
  $('home').hidden = true
  $('match').hidden = false
  pads.forEach((p, i) => {
    p.reset()
    const ai = i === 1 && mode === 'Expedition'
    p.root.classList.toggle('rival', ai)
    p.el('.tools').hidden = ai
    p.el('.tag').hidden = true
    p.el('h3').textContent = ai ? 'Wild rival' : i ? 'Coral ◆' : 'Teal ●'
  })
  note('', 0)
  buttons()
}
function home() {
  playing = false
  dialog.close()
  $('home').hidden = false
  $('match').hidden = true
  sock?.close()
  sock = undefined
  room = ''
  linked = [false, false]
  inflight = [false, false]
  pads.forEach((p) => p.reset())
  sketches.clear()
  scene = new Scene(new Game())
  landscape()
  if (guest) {
    books = [{}, {}]
    expedition = new Expedition()
  }
}
function results() {
  playing = false
  const win = game.winner,
    solo = game.mode === 'Expedition'
  if (solo && win === 0) {
    expedition.cleared.add(level)
    save()
  }
  const next = solo && win === 0 ? expedition.next(level) : undefined
  const title =
    win === 2
      ? 'A draw!'
      : solo
        ? win
          ? 'The wild wins!'
          : 'Chapter cleared!'
        : (win ? 'Coral' : 'Teal') + ' wins!'
  modal(
    title,
    '<p>' +
      game.life.join(' &nbsp; — &nbsp; ') +
      ' lives · ' +
      game.log.length +
      ' animals sent · ' +
      Math.round(game.tick / 30) +
      ' seconds</p><canvas id="fin" width="600" height="150"></canvas><button class="primary" id="again">Rematch</button>' +
      (next !== undefined ? '<button id="next">Next chapter</button>' : '') +
      '<button id="watch">Watch</button><button id="export">Save replay</button><button id="exit">Home</button>',
    false,
  )
  for (const side of [0, 1]) {
    const last = game.log.findLast((x) => x.side === side)
    if (last)
      sprite(sketches.get(side + '-' + last.seq) ?? examples[last.species], last.species).draw(
        ctx('fin'),
        150 + 300 * side,
        76,
        120,
        0,
        side,
        1,
        'Illustrated',
        0,
        0,
        2,
        true,
      )
  }
  const data = {
    version: 3,
    mode: game.mode,
    habitat,
    ticks: game.tick,
    log: game.log,
    sketches: [...sketches] as [string, Ink][],
  }
  click('export', () => download('sketch-wars.json', data))
  click('watch', () => {
    modal('Match replay', '<div id="recording"></div><button id="exit">Home</button>', false)
    review($('recording'), data)
    click('exit', home)
  })
  click('again', () => start(game.mode, level))
  click('exit', home)
  if (next !== undefined) click('next', () => start('Expedition', next))
}
function step() {
  if (game.mode === 'Expedition') rival.step(game, level)
  game.step()
  for (const e of game.events) {
    const a = e.actor
    if (a) {
      if (e.kind === 'spawn') {
        const ink = sketches.get(a.side + '-' + a.seq) ?? examples[a.species]
        scene.attach(a, ink, settings.look)
        if (roster[a.species].home === habitat) scene.effect(a, 'Home +5%', 'bonus')
      } else {
        const label = e.kind === 'out' ? 'Poof!' : e.kind === 'breach' ? 'Breach!' : e.label + ' −' + e.amount
        scene.effect(a, label, e.kind)
        beep(e.kind === 'breach' ? 190 : 300)
        if (e.kind === 'breach') note((a.side ? 'Coral' : 'Teal') + ' broke through!', 54)
      }
    }
    if (e.kind === 'round') {
      note(e.label!, 50)
      scene.art.clear()
    }
    if (e.kind === 'end') results()
  }
  game.events.length = 0
  if (game.tick > noticeUntil) $('notice').textContent = ''
  if (game.tick % 3 === 0) {
    const duel = game.mode === 'Duel'
    $('clock').textContent =
      habitats[habitat] +
      ' · ' +
      (duel
        ? game.phase === 'draw'
          ? Math.ceil((game.until - game.tick) / 30) + 's'
          : game.phase === 'fight'
            ? 'Clash'
            : 'Next round'
        : Math.floor(game.tick / 1800) + ':' + String(Math.floor(game.tick / 30) % 60).padStart(2, '0'))
    buttons()
    if (game.tick % 15 === 0)
      linked.forEach((ok, side) => {
        if (ok) send({ side, life: game.life[side], count: game.count(side), habitat, settings, online })
      })
  }
}
let prev = 0,
  acc = 0,
  coverTime = -10
function frame(now: number) {
  const delta = Math.min(200, now - prev)
  prev = now
  if (!join && !dialog.open) {
    if (playing) {
      acc += delta
      while (acc >= 1000 / 30 && playing) {
        step()
        acc -= 1000 / 30
      }
      if (game.mode === 'Expedition') pads[1].drawRival(rival, settings.reduced)
      scene.draw(ctx('field'), settings.look, settings.reduced, false, true)
    } else if (!$('home').hidden && now - coverTime > 65) {
      display(now / 1000, settings.reduced)
      coverTime = now
    }
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
function pause() {
  if (!playing || join) return
  modal(
    'Paused',
    '<button id="resume" class="primary">Resume</button><button id="restart">Restart</button><button id="review">Field guide</button><button id="exit">Home</button><p>Recognition · ' +
      (online ? (localGPU() ? 'SketchNet · WebGPU' : available || 'Reconnecting') : 'Local shape matching') +
      '</p>',
  )
  click('resume', () => dialog.close())
  click('restart', () => start(game.mode, level))
  click('exit', home)
  click('review', () => guide())
}
document.onvisibilitychange = () => {
  if (document.hidden && playing && !dialog.open) pause()
}
document.onkeydown = (e) => {
  if (!dialog.open && playing) {
    if (e.key === 'Escape') pause()
    if (e.code === 'KeyZ') pads[0].undo()
    if (e.code === 'KeyM') pads[1].undo()
    if (e.code === 'KeyQ') pads[0].send()
    if (e.code === 'KeyP') pads[1].send()
  }
}
click('battle', () => start('Battle'))
click('duel', () => start('Duel'))
click('pause', pause)
click('habitat', () => {
  habitat = (habitat + 1) % habitats.length
  landscape()
})
click('solo', () => {
  const open = expedition.open
  modal(
    'Expedition',
    '<p>Choose any open chapter. Each first win opens another.</p>' +
      chapters
        .map(
          (c, i) =>
            '<button id="ch' +
            i +
            '" ' +
            (expedition.cleared.has(i) || open.includes(i) ? '' : 'disabled') +
            '>' +
            (i + 1) +
            ' · ' +
            c.title +
            (expedition.cleared.has(i) ? ' ✓' : '') +
            '<small>' +
            habitats[c.habitat] +
            '</small></button>',
        )
        .join(''),
  )
  chapters.forEach((_, i) => click('ch' + i, () => start('Expedition', i)))
})
click('how', () =>
  modal(
    'How to play',
    '<p><b>Battle</b> · Sketch anywhere on your half. Pause to reveal the guess. Add details or erase to change it. A clear, detailed animal lasts longer.</p><p>Deploy where your sketch stands. Your creature fights by itself while you draw again. Send up to three at once. A breach costs a life. Protect all three hearts!</p><p><b>Duel</b> · Ready one drawing before each ten-second bell. Push twice from centre to score. Three breaches win.</p><p><b>Expedition</b> · Play solo against a rival. Study its next move and counter it.</p><p>Check the field guide for ideas. Keyboard shortcuts Q and P deploy left and right. Z and M undo.</p>',
  ),
)
click('options', () => {
  modal(
    'Settings',
    '<label>Artwork<select id="look">' +
      ['Ink', 'Illustrated', 'Enchanted'].map((l) => '<option>' + l + '</option>').join('') +
      '</select></label><p>Enchanted sends the drawing to the game server for a painted texture. Illustrated colour appears first.</p>' +
      [
        ['scored', 'Drawing quality bonuses'],
        ['anatomical', 'Experimental proportions'],
        ['sound', 'Sound'],
        ['reduced', 'Reduced motion'],
        ['contrast', 'High contrast'],
        ['guest', 'Guest session'],
      ]
        .map(([k, t]) => '<label>' + t + '<input type="checkbox" id="' + k + '"></label>')
        .join('') +
      '<button id="wipe">Reset saved progress</button><p>Reader · ' +
      (localGPU() ? 'SketchNet · WebGPU' : available || 'Local shape matching') +
      (hosted &&
      isSecureContext &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname) &&
      !localGPU()
        ? ' <button id="gpu">Try WebGPU (85 MB)</button>'
        : '') +
      '<br>Paint · ' +
      (paintReady ? 'ControlNet ready' : 'Illustrated fallback') +
      '</p>',
  )
  const gpu = $<HTMLButtonElement>('gpu')
  if (gpu)
    gpu.onclick = async () => {
      gpu.disabled = true
      gpu.textContent = 'Loading SketchNet…'
      try {
        await loadGPU()
        gpu.textContent = 'WebGPU ready'
      } catch (error) {
        console.warn(error)
        gpu.textContent = 'WebGPU unavailable'
      }
    }
  const sel = $<HTMLSelectElement>('look')
  sel.value = settings.look
  sel.onchange = () => {
    settings.look = sel.value
    save()
  }
  for (const key of ['scored', 'anatomical', 'sound', 'reduced', 'contrast', 'guest'] as const) {
    const box = $<HTMLInputElement>(key)
    box.checked = key === 'guest' ? guest : settings[key]
    box.onchange = () => {
      if (key === 'guest') {
        guest = box.checked
        books = [{}, {}]
        expedition = new Expedition()
        if (!guest) location.reload()
        return
      }
      settings[key] = box.checked
      document.body.classList.toggle('contrast', settings.contrast)
      save()
    }
  }
  click('wipe', () => {
    if (confirm('Remove saved drawings and chapter progress?')) {
      localStorage.removeItem('sw-v1')
      location.reload()
    }
  })
})
function guide(side = 0) {
  modal(
    'Field guide',
    '<div class="row"><button id="teal">Teal</button><button id="coral">Coral</button></div><p id="details">Tap an animal to see its moves and try a matchup. Stars mark discoveries.</p><div id="practice"></div><div class="row filters"><button data-filter="all">All</button><button data-filter="new">New</button><button data-filter="native">Home</button><button data-filter="mine">My drawings</button></div><div class="grid">' +
      roster
        .map(
          (s, i) =>
            '<button id="g' +
            i +
            '"><canvas width="176" height="140"></canvas>' +
            s.name +
            (books[side][i] ? ' ★' : '') +
            '</button>',
        )
        .join('') +
      '</div><p><small>25 guide sketches adapted from <a href="https://github.com/googlecreativelab/quickdraw-dataset" target="_blank" rel="noopener">Google Quick, Draw!</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a></small></p>',
  )
  click('teal', () => guide(0))
  click('coral', () => guide(1))
  $(side ? 'coral' : 'teal').classList.add('chosen')
  const filters = document.querySelectorAll<HTMLButtonElement>('.filters button')
  const discovered = (i: number) => valid(books[side][i])
  const refresh = (filter: string) => {
    let visible = 0
    roster.forEach((s, i) => {
      const shown =
        filter === 'all' ||
        (filter === 'new' && i >= 15) ||
        (filter === 'native' && s.home === habitat) ||
        (filter === 'mine' && discovered(i))
      $('g' + i).hidden = !shown
      if (shown) visible++
    })
    $('details').textContent = visible
      ? visible +
        ' of ' +
        roster.length +
        ' animals · ' +
        roster.filter((_, i) => discovered(i)).length +
        ' discovered. Home habitat · ' +
        habitats[habitat] +
        '.'
      : 'Your deployed drawings will appear here.'
    $('practice').replaceChildren()
    for (const button of filters) button.classList.toggle('chosen', button.dataset.filter === filter)
  }
  filters.forEach((b) => (b.onclick = () => refresh(b.dataset.filter!)))
  roster.forEach((s, i) => {
    const art = discovered(i) ? books[side][i] : examples[i]
    sprite(art, i).draw(
      $('g' + i)
        .querySelector('canvas')!
        .getContext('2d')!,
      88,
      72,
      111,
      0,
      0,
      1,
      'Illustrated',
      0,
      0,
      2,
      true,
    )
    click('g' + i, () => {
      $('details').innerHTML =
        '<b>' +
        s.name +
        ' · ' +
        s.move +
        '</b> · ' +
        habitats[s.home] +
        '<br>' +
        s.description +
        '<br>Strong against ' +
        s.prey.join(', ') +
        '. Watch for ' +
        counters(i)
          .map((x) => x.name)
          .join(', ') +
        '.'
      practice($('practice'), i, habitat, art, download)
      dialog.scrollTop = 0
    })
  })
  refresh('all')
}
click('guide', () => guide())
click('lookup', () => guide())
function download(name: string, value: unknown) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(value)], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
click('lab', () => {
  modal(
    'Art lab',
    '<div class="row"><select id="species">' +
      roster.map((s) => '<option>' + s.name + '</option>').join('') +
      '</select><button id="generate">Paint with AI</button></div><p id="hint">Scrub from the first stroke to the last hit.</p><canvas width="760" height="395" id="labview"></canvas><input aria-label="Lifecycle" type="range" id="scrub" min="0" max="1000" value="360"><div class="row"><button id="play">Play</button><button id="flip">Flip</button><button id="sample">Export strokes</button><label class="upload">Import<input type="file" id="import" hidden accept=".json"></label></div><p>Or load a saved match <input type="file" id="loadGame" accept=".json"></p>',
  )
  const sel = $<HTMLSelectElement>('species'),
    slider = $<HTMLInputElement>('scrub'),
    c = ctx('labview')
  let id = 0,
    ink = examples[id],
    actor = sprite(ink, id),
    generated = sprite(ink, id),
    flip = 0,
    running = false
  function draw() {
    const k = Number(slider.value) / 1000
    c.clearRect(0, 0, 760, 395)
    const hp = clamp((0.99 - k) * 2.25)
    for (let i = 0; i < 3; i++) {
      const x = 133 + i * 247
      caption(c, ['Ink', 'Illustrated', 'Enchanted'][i], x, 42)
      if (k < 0.2) {
        c.save()
        c.translate(x - 128, 55)
        for (const s of ink)
          stroke(
            c,
            s.filter((p) => p.t - ink[0][0].t <= (ink.at(-1)!.at(-1)!.t - ink[0][0].t) * k * 5),
          )
        c.restore()
      } else {
        c.save()
        c.globalAlpha = clamp((1 - k) * 17)
        ;(i === 2 ? generated : actor).draw(
          c,
          x,
          190,
          180,
          k * 7,
          flip,
          hp,
          i ? 'Illustrated' : 'Ink',
          clamp(1 - Math.abs(0.5 - k) * 18),
          clamp(1 - Math.abs(0.66 - k) * 20),
          (k - 0.2) * 7,
        )
        c.restore()
      }
    }
    caption(
      c,
      k < 0.2
        ? 'Sketch'
        : k < 0.32
          ? 'Pigment'
          : k < 0.47
            ? 'Move'
            : k < 0.55
              ? 'Strike'
              : k < 0.91
                ? 'Damage'
                : 'Dissolve',
      380,
      365,
    )
  }
  function reset() {
    actor = sprite(ink, id)
    generated = sprite(ink, id)
    $('hint').textContent = 'Enchanted uses Illustrated until you paint.'
    draw()
  }
  sel.onchange = () => {
    id = sel.selectedIndex
    ink = examples[id]
    reset()
  }
  slider.oninput = draw
  click('flip', () => {
    flip = 1 - flip
    draw()
  })
  click('sample', () => download('animal.json', ink))
  const file = $<HTMLInputElement>('loadGame')
  file.onchange = async () => {
    try {
      if (file.files![0].size > 16000000) throw Error()
      const match = recording(JSON.parse(await file.files![0].text()))
      modal('Match replay', '<div id="recording"></div>')
      review($('recording'), match)
    } catch {
      $('hint').textContent = 'Choose a valid Sketch Wars replay.'
    }
  }
  const input = $<HTMLInputElement>('import')
  input.onchange = async () => {
    try {
      const data = JSON.parse(await input.files![0].text())
      if (!valid(data)) throw Error()
      ink = fit(data)
      reset()
    } catch {
      $('hint').textContent = 'Choose a valid exported stroke file.'
    }
  }
  click('generate', async () => {
    const target = generated
    const hint = $('hint')
    hint.textContent = 'Painting…'
    try {
      await paint(target, ink, id)
      if (target === generated) {
        hint.textContent = 'Painted texture ready'
        draw()
      }
    } catch {
      hint.textContent = 'Paint unavailable. Using Illustrated.'
    }
  })
  click('play', () => {
    if (running) {
      running = false
      return
    }
    const t = performance.now()
    running = true
    const playEl = $('play')
    function play() {
      if (!dialog.open || !slider.isConnected) return
      if (!running) {
        playEl.textContent = 'Play'
        return
      }
      slider.value = String(Math.min(1000, (performance.now() - t) / 8))
      draw()
      if (Number(slider.value) < 1000) requestAnimationFrame(play)
      else {
        running = false
        playEl.textContent = 'Replay'
      }
    }
    playEl.textContent = 'Stop'
    play()
  })
  reset()
})
function connect() {
  const socket = new WebSocket(
    (location.protocol === 'https:' ? 'wss://' : 'ws://') +
      location.host +
      '/' +
      (join ? '?room=' + encodeURIComponent(join) : ''),
  )
  sock = socket
  socket.onmessage = async (e) => {
    if (socket !== sock) return
    const m = JSON.parse(e.data),
      i = m.side
    if (join) {
      if (m.side != null) phoneSide = m.side
      if (m.settings) {
        settings = m.settings
        if (habitat !== m.habitat) {
          habitat = m.habitat
          landscape()
        }
        online = m.online
      }
      $('clock').textContent = (phoneSide ? 'Coral' : 'Teal') + ' · ' + habitats[habitat]
      pads[0].root.style.setProperty('--accent', team[phoneSide])
      pads[0].el('h3').textContent = phoneSide ? 'Coral ◆' : 'Teal ●'
      if (m.ack !== undefined) {
        inflight[0] = false
        if (m.ack) pads[0].reset()
        else pads[0].el('.msg').textContent = 'Not launched. Check the screen or add details.'
      }
      pads[0].status(
        m.life ?? 3,
        m.count ?? 0,
        inflight[0] || m.count === 3,
        inflight[0] ? 'Sending…' : m.count === 3 ? 'Field full' : 'Deploy',
      )
      return
    }
    if (m.id) {
      room = m.id
      const img = $<HTMLImageElement>('qr')
      if (!img) return
      $('link').textContent = location.origin + '/?join=' + room
      img.src = await fetch('/qr?room=' + room).then((r) => r.json())
    } else if (m.connected !== undefined) {
      linked[i] = m.connected
      if ($('connections')) $('connections').textContent = linked.filter(Boolean).length + ' phones linked'
      if (!m.connected && playing) pause()
    } else if (valid(m.ink) && !inflight[i]) {
      inflight[i] = true
      const old = game
      let ok = false
      try {
        const { pick } = await identify(m.ink, online, settings.anatomical, settings.scored)
        if (old === game && linked[i] && pick) ok = deploy(i, { ...pick, lane: m.lane, origin: m.origin })
      } finally {
        inflight[i] = false
        send({ side: i, ack: ok, count: game.count(i), life: game.life[i] })
      }
    }
  }
  socket.onclose = () => {
    if (sock !== socket) return
    if (join)
      modal(
        'Disconnected',
        '<p>Rejoin the room or scan a new code.</p><button id="retry">Reconnect</button>',
        false,
      )
    else {
      linked = [false, false]
      if (playing) pause()
    }
    if ($('retry')) click('retry', () => location.reload())
  }
}
click('phones', () => {
  if (!hosted) {
    modal(
      'Play with phones',
      '<p>Open the game from the game server on your network to use phone controllers.</p>',
    )
    return
  }
  modal(
    'Play with phones',
    '<p>Scan on one or two phones on the same network. Keep this screen open.</p><img id="qr" alt="Join this game"><code id="link"></code><p id="connections">Waiting for phones…</p><button class="primary" id="begin">Start Battle</button>',
  )
  connect()
  click('begin', () => start('Battle'))
})
dialog.onclose = () => {
  if (!playing && !join && sock) {
    sock.close()
    sock = undefined
    linked = [false, false]
  }
}
if (join) {
  $('home').hidden = true
  $('match').hidden = false
  $('match').classList.add('phone')
  $('clock').textContent = 'Connecting…'
  online = true
  connect()
}
