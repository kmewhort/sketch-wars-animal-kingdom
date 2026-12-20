import { Game } from '../packages/sim/game.ts'
import { roster } from '../packages/sim/content.ts'
import { createBdd } from 'playwright-bdd'
import { expect, test, type Page } from '@playwright/test'
import { examples, valid } from '../web/src/ink'
import { readFileSync } from 'node:fs'
const { Given, When, Then, After } = createBdd()
type Context = {
  answer?: [string, number][]
  delay?: number
  fail?: boolean
  phones: Page[]
  url?: string
  errors: string[]
  foot?: { x: number; y: number; w: number }
  image?: string
  impact?: number
}
const contexts = new WeakMap<Page, Context>()
const state = (page: Page) => contexts.get(page)!
const pad = (page: Page, side: string) => page.locator(side === 'Teal' ? '#left' : '#right')
const btn = (p: Page, id: string) => p.locator('#' + id).click()
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
Given('two players at the drawing table', async ({ page, context }) => {
  const s: Context = { phones: [], errors: [] }
  contexts.set(page, s)
  page.on('pageerror', (e) => s.errors.push(e.message))
  context.on('page', (p) => p.on('pageerror', (e) => s.errors.push(e.message)))
  await context.route('**/health', (route) =>
    route.fulfill({ json: { recognizer: 'Test reader', paint: 'Test painter' } }),
  )
  await context.route('**/read', async (route) => {
    const ink = route.request().postDataJSON().ink
    const answer = s.answer ?? [[ink[0][0].x < 180 ? 'bee' : 'frog', 0.96]]
    if (s.delay) await sleep(s.delay)
    if (s.fail) {
      s.fail = false
      await route.fulfill({ status: 503 })
      return
    }
    await route.fulfill({ json: answer })
  })
  // Advance only animation frames. Real timers still exercise debounce, I/O and pointer events.
  await page.addInitScript(() => {
    let t = 0,
      callbacks = new Set<FrameRequestCallback>()
    window.requestAnimationFrame = (fn) => {
      callbacks.add(fn)
      return callbacks.size
    }
    Object.assign(window, {
      advance: (ms: number) => {
        while (ms > 0) {
          const delta = Math.min(ms, 195)
          ms -= delta
          t += delta
          const batch = callbacks
          callbacks = new Set()
          batch.forEach((fn) => fn(t))
        }
      },
    })
  })
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  await advance(page, 0.2)
})
After(async ({ page }) => {
  if (state(page)) expect(state(page).errors).toEqual([])
})
async function advance(page: Page, seconds: number) {
  await page.evaluate((ms) => (window as any).advance(ms), seconds * 1000)
}
Given('a Battle has started', async ({ page }) => {
  await btn(page, 'battle')
  await advance(page, 0.12)
})
Given('a Duel has started', async ({ page }) => {
  await btn(page, 'duel')
  await advance(page, 0.12)
})
Given('the reader sees {string} at {float}', async ({ page }, word: string, p: number) => {
  state(page).answer = [[word, p]]
})
Given('a tree outranks a bee', async ({ page }) => {
  state(page).answer = [
    ['tree', 0.55],
    ['bee', 0.45],
  ]
})
Given('the reader is slow', async ({ page }) => {
  state(page).delay = 470
})
Given('the reader fails once', async ({ page }) => {
  state(page).fail = true
})
Given('the display is {int} by {int}', async ({ page }, width, height) =>
  page.setViewportSize({ width, height }),
)
async function sketch(page: Page, side: string, animal: string, center = 0.54, horizontal = 0.5) {
  // Deterministic pen replay. Separate CDP multi-touch and real mouse tests cover capture.
  const el = pad(page, side).locator('canvas')
  const paths =
    animal === 'eye'
      ? [
          [
            { x: 70, y: 48, t: 10 },
            { x: 73, y: 51, t: 20 },
          ],
        ]
      : examples[animal === 'frog' ? 0 : animal === 'ant' ? 24 : 1]
  await el.evaluate(
    (node, { lines, center, horizontal }) => {
      const c = node as HTMLCanvasElement,
        r = c.getBoundingClientRect()
      const size = Math.min(r.width * 0.76, r.height * 0.3)
      const capture = c.setPointerCapture
      c.setPointerCapture = () => {}
      try {
        for (const s of lines) {
          const fire = (kind: string, p: (typeof s)[number]) => {
            const e = new PointerEvent(kind, {
              bubbles: true,
              pointerId: 77,
              pointerType: 'pen',
              clientX: r.left + r.width * horizontal + ((p.x - 128) * size) / 256,
              clientY: r.top + r.height * center + ((p.y - 128) * size) / 256,
            })
            Object.defineProperty(e, 'timeStamp', { value: p.t })
            c.dispatchEvent(e)
          }
          s.forEach((q, i) => fire(i ? 'pointermove' : 'pointerdown', q))
          fire('pointerup', s.at(-1)!)
        }
      } finally {
        c.setPointerCapture = capture
      }
    },
    { lines: paths, center, horizontal },
  )
}
When('{word} draws the {word}', async ({ page }, side, animal) => sketch(page, side, animal))
When('{word} adds an eye', async ({ page }, side) => sketch(page, side, 'eye'))
When('{word} taps {word}', async ({ page }, side, action) =>
  pad(page, side).getByRole('button', { name: action, exact: true }).click(),
)
Then('{word} sees {string}', async ({ page }, side, name) =>
  expect(pad(page, side).locator('.name')).toHaveText(name),
)
Then('{word} can deploy', async ({ page }, side) => expect(pad(page, side).locator('.deploy')).toBeEnabled())
Then('{word} cannot deploy', async ({ page }, side) =>
  expect(pad(page, side).locator('.deploy')).toBeDisabled(),
)
Then('neither player has a species picker', async ({ page }) => {
  await expect(page.locator('aside select,aside input,aside [role=combobox]')).toHaveCount(0)
  for (const side of ['Teal', 'Coral']) await expect(pad(page, side).locator('button')).toHaveCount(3)
})
Then('{word} has an empty pad', async ({ page }, side) =>
  expect(pad(page, side).locator('.tag')).toBeHidden(),
)
Then('{word} still has ink', async ({ page }, side) => expect(pad(page, side).locator('.tag')).toBeVisible())
When('{word} clears while recognition is pending', async ({ page }, side) => {
  await expect(pad(page, side).locator('.tag')).toHaveAttribute('aria-busy', 'true')
  await pad(page, side).getByRole('button', { name: 'Clear' }).click()
  await sleep(600)
})
When('{word} edits while recognition is pending', async ({ page }, side) => {
  await expect(pad(page, side).locator('.tag')).toHaveAttribute('aria-busy', 'true')
  state(page).answer = [['bee', 0.97]]
  await sketch(page, side, 'eye')
})
When('I inspect the elephant in the field guide', async ({ page }) => {
  await btn(page, 'lookup')
  await btn(page, 'g6')
})
Then("I see the elephant's counters", async ({ page }) =>
  expect(page.locator('#details')).toContainText('Watch for Bee'),
)
When('I close the sheet', async ({ page }) => btn(page, 'close'))
When('two fingers trace different paths on opposite pads', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  const pts = await page.locator('aside canvas').evaluateAll((nodes) =>
    nodes.map((n, id) => {
      const r = n.getBoundingClientRect()
      return { id, x: r.x + 42, y: r.y + 52 }
    }),
  )
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts })
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: pts.map((p) => ({ ...p, x: p.x + 56, y: p.y + 32 })),
  })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
})
When('a mouse stroke crosses both pads', async ({ page }) => {
  const a = (await page.locator('#left canvas').boundingBox())!,
    b = (await page.locator('#right canvas').boundingBox())!
  await page.mouse.move(a.x + 20, a.y + 20)
  await page.mouse.down()
  await page.mouse.move(b.x + 40, b.y + 65, { steps: 18 })
  await page.mouse.up()
})
When('{word} erases across the page', async ({ page }, side) => {
  await pad(page, side).getByRole('button', { name: 'Erase' }).click()
  const r = (await pad(page, side).locator('canvas').boundingBox())!
  await page.mouse.move(r.x + 10, r.y + r.height * 0.6)
  await page.mouse.down()
  await page.mouse.move(r.x + r.width - 10, r.y + r.height * 0.6, { steps: 20 })
  await page.mouse.up()
})
Then('the pads do not overlap', async ({ page }) => {
  const a = (await page.locator('#left canvas').boundingBox())!,
    b = (await page.locator('#right canvas').boundingBox())!
  expect(a.x + a.width).toBeLessThanOrEqual(b.x)
  expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width)
})
async function sendAnimal(page: Page, side: string, animal: string, lane: string) {
  const root = pad(page, side)
  await sketch(page, side, animal, lane === 'Top' ? 0.18 : lane === 'Low' ? 0.88 : 0.54)
  await root.locator('.deploy').click()
  await advance(page, 0.12)
}
When('{word} sends a {word} on {word}', async ({ page }, side, animal, lane) =>
  sendAnimal(page, side, animal, lane),
)
Then('{word} has {int} fighters', async ({ page }, side, n) =>
  expect(pad(page, side).locator('.slots')).toHaveText('●'.repeat(n) + '○'.repeat(3 - n)),
)
Then('{word} has {int} lives', async ({ page }, side, n) =>
  expect(pad(page, side).locator('.life')).toHaveText('♥'.repeat(n)),
)
When('{int} game seconds elapse', async ({ page }, n) => advance(page, n))
When('both armies deploy in all lanes', async ({ page }) => {
  for (const lane of ['Top', 'Mid', 'Low'])
    for (const side of ['Teal', 'Coral']) await sendAnimal(page, side, 'frog', lane)
})
When('I pause the game', async ({ page }) => btn(page, 'pause'))
When('I resume', async ({ page }) => btn(page, 'resume'))
When('I restart', async ({ page }) => {
  await btn(page, 'pause')
  await btn(page, 'restart')
})
When('Teal wins an uncontested Battle', async ({ page }) => {
  for (let n = 0; n < 3; n++) {
    await sendAnimal(page, 'Teal', 'bee', 'Mid')
    await advance(page, 10)
  }
})
Then('the result is {string}', async ({ page }, title) => expect(page.locator('dialog h2')).toHaveText(title))
async function download(p: Page, id: string) {
  const d = p.waitForEvent('download')
  await btn(p, id)
  return JSON.parse(readFileSync((await (await d).path())!, 'utf8'))
}
Then('the replay contains three accepted deployments', async ({ page }) => {
  const data = await download(page, 'export')
  expect(data.log).toHaveLength(3)
  expect(data.log.map((o: any) => o.seq)).toEqual([0, 1, 2])
  expect(data.sketches.every(([, ink]: any) => valid(ink))).toBe(true)
})
When('I choose Rematch', async ({ page }) => btn(page, 'again'))
When('I reload and open the guide', async ({ page }) => {
  await page.reload()
  await btn(page, 'guide')
})
Then('only Coral has discovered the frog', async ({ page }) => {
  await expect(page.locator('#g0')).toHaveText('Frog')
  await btn(page, 'coral')
  await expect(page.locator('#g0')).toHaveText('Frog ★')
})
When('I press {word}', async ({ page }, key) => {
  await page.keyboard.press(key.toLowerCase())
  await advance(page, 0.12)
})
When('I begin Expedition', async ({ page }) => {
  await btn(page, 'solo')
  await btn(page, 'ch0')
  await advance(page, 0.2)
})
Then('the rival announces a bee in the middle', async ({ page }) => {
  await expect(page.locator('#right .name')).toHaveText('Bee')
  const tag = (await page.locator('#right .tag').boundingBox())!
  const field = (await page.locator('#field').boundingBox())!
  expect((tag.y + tag.height - field.y) / field.height).toBeGreaterThan(0.36)
  expect((tag.y + tag.height - field.y) / field.height).toBeLessThan(0.54)
})
When('I return home', async ({ page }) => btn(page, 'exit'))
When('I open the chapter list', async ({ page }) => btn(page, 'solo'))
When('I start chapter {int}', async ({ page }, n) => {
  await btn(page, 'ch' + (n - 1))
  await advance(page, 0.2)
})
Then('the first {int} chapters are playable', async ({ page }, n) => {
  for (let i = 0; i < n; i++) await expect(page.locator('#ch' + i)).toBeEnabled()
  await expect(page.locator('#ch' + n)).toBeDisabled()
})
Then('chapter {int} is marked cleared', async ({ page }, n) => {
  await expect(page.locator('#ch' + (n - 1))).toContainText('✓')
})
When('I open the art lab', async ({ page }) => {
  await btn(page, 'lab')
  state(page).image = await page.locator('#labview').evaluate((c: any) => c.toDataURL())
})
When('I scrub to damage and flip the sketch', async ({ page }) => {
  await page.locator('#scrub').fill('730')
  await btn(page, 'flip')
})
Then('the lab image changes', async ({ page }) =>
  expect((await page.locator('#labview').evaluate((c: any) => c.toDataURL())) !== state(page).image).toBe(
    true,
  ),
)
Then('I can export valid strokes', async ({ page }) =>
  expect(valid(await download(page, 'sample'))).toBe(true),
)
Given('painting is unavailable', async ({ page }) =>
  page.route('**/paint', (route) => route.fulfill({ status: 503 })),
)
When('I request a generated fill', async ({ page }) => btn(page, 'generate'))
Then('the lab explains the fallback', async ({ page }) =>
  expect(page.locator('#hint')).toContainText('Using Illustrated'),
)
When('I change to ink and reduced motion', async ({ page }) => {
  await btn(page, 'options')
  await page.selectOption('#look', 'Ink')
  await page.check('#reduced')
})
When('I reload settings', async ({ page }) => {
  await page.reload()
  await btn(page, 'options')
})
Then('my visual choices are remembered', async ({ page }) => {
  await expect(page.locator('#look')).toHaveValue('Ink')
  await expect(page.locator('#reduced')).toBeChecked()
})
When('I cycle the habitat {int} times', async ({ page }, n) => {
  for (let i = 0; i < n; i++) await btn(page, 'habitat')
})
Then('the clock shows {string}', async ({ page }, place) =>
  expect(page.locator('#clock')).toContainText(place),
)
async function room(page: Page, n: number) {
  await btn(page, 'phones')
  await expect(page.locator('#link')).toContainText('?join=')
  const st = state(page)
  st.url = await page.locator('#link').innerText()
  for (let i = 0; i < n; i++) {
    const ph = await page.context().newPage()
    st.phones.push(ph)
    await ph.setViewportSize({ width: 390, height: 844 })
    await ph.goto(st.url)
    await expect(page.locator('#connections')).toHaveText(i + 1 + ' phones linked')
  }
  await btn(page, 'begin')
  await advance(page, 0.6)
}
Given('a phone is connected', async ({ page }) => room(page, 1))
Given('two phones are connected', async ({ page }) => room(page, 2))
When('the phone sketches a frog', async ({ page }) => sketch(state(page).phones[0], 'Teal', 'frog'))
Then('the screen has no phone ink', async ({ page }) => expect(page.locator('#left .tag')).toBeHidden())
When('the phone deploys', async ({ page }) => {
  const ph = state(page).phones[0]
  await ph.locator('#left .deploy').click()
  await expect(ph.locator('#left .tag')).toBeHidden()
  await advance(page, 0.2)
})
Then('the phone pad clears', async ({ page }) =>
  expect(state(page).phones[0].locator('#left .tag')).toBeHidden(),
)
When('the first phone disconnects', async ({ page }) => state(page).phones[0].close())
Then('the match is paused', async ({ page }) => expect(page.locator('dialog h2')).toHaveText('Paused'))
When('a third phone tries to join', async ({ page }) => {
  const ph = await page.context().newPage()
  state(page).phones.push(ph)
  await ph.goto(state(page).url ?? '/?join=invalid')
})
Then('the extra phone is rejected', async ({ page }) =>
  expect(state(page).phones.at(-1)!.locator('dialog h2')).toHaveText('Disconnected'),
)
Then('the server rejects malformed ink', async ({ request }) => {
  for (const ink of [null, [], [[]], [[{ x: 1, y: 1 }]], [[{ x: 99999, y: 0, t: 0 }]]]) {
    const result = await request.post('/read', { data: { ink } })
    expect(result.status()).toBe(400)
  }
})
const api = process.env.MODEL_URL
Given('a separate model endpoint is configured', async ({ page }) => {
  test.skip(!api, 'Set MODEL_URL for the GPU integration check')
})
Then('the animal reader and painter are ready', async ({ request }) =>
  expect(await (await request.get(api + '/health')).json()).toEqual({
    recognizer: 'SketchNet Animals',
    paint: 'ControlNet',
  }),
)
Then('the recognizer identifies a bee', async ({ request }) => {
  const data = await (await request.post(api + '/read', { data: { ink: examples[1] } })).json()
  expect(data[0][0]).toBe('bee')
})
Then('ControlNet returns a decodable image', async ({ page, request }) => {
  const image = await (
    await request.post(api + '/paint', { data: { ink: examples[0], name: 'Frog' } })
  ).json()
  expect(
    await page.evaluate(async (data) => {
      const i = new Image()
      i.src = 'data:image/webp;base64,' + data
      await i.decode()
      return i.width
    }, image),
  ).toBe(384)
})
When('I rush the upper lane', async ({ page }) => {
  for (let i = 0; i < 3; i++) {
    await sendAnimal(page, 'Teal', 'bee', 'Top')
    await advance(page, 0.6)
  }
  await advance(page, 10)
})
When('I reload the campaign', async ({ page }) => {
  await page.reload()
  await btn(page, 'solo')
})
When('Coral readies alone in six rounds', async ({ page }) => {
  for (let i = 0; i < 6; i++) {
    await sendAnimal(page, 'Coral', 'bee', 'Mid')
    await advance(page, 12)
  }
})
When('I enable guest mode', async ({ page }) => {
  await btn(page, 'options')
  await page.check('#guest')
  await btn(page, 'close')
})
Then('neither side has discovered the bee', async ({ page }) => {
  for (const id of ['teal', 'coral']) {
    await btn(page, id)
    await expect(page.locator('#g1')).toHaveText('Bee')
  }
})
When('both phones deploy', async ({ page }) => {
  await Promise.all(
    state(page).phones.map(async (ph, i) => {
      await sketch(ph, 'Teal', i ? 'bee' : 'frog')
      await ph.locator('#left .deploy').click()
      await expect(ph.locator('#left .tag')).toBeHidden()
    }),
  )
  await advance(page, 0.3)
})
When('the host leaves the match', async ({ page }) => {
  await btn(page, 'pause')
  await btn(page, 'exit')
  await expect(state(page).phones[0].locator('dialog h2')).toHaveText('Disconnected')
})
Then('the server rejects a free-form prompt', async ({ request }) => {
  const res = await request.post('/paint', { data: { ink: examples[1], name: 'not a species' } })
  expect(res.status()).toBe(404)
})
When('Teal improves the drawing', async ({ page }) => {
  state(page).image = await page.locator('#left [data-stat="max"] small').innerText()
  await sketch(page, 'Teal', 'eye')
})
Then('the health preview increases', async ({ page }) => {
  await expect(page.locator('#left .confidence')).toHaveText('(96%)')
  expect(parseInt(await page.locator('#left [data-stat="max"] small').innerText())).toBeGreaterThan(
    parseInt(state(page).image!),
  )
})
Then('the Teal label disappears', async ({ page }) => {
  await expect(page.locator('#left .tag')).toBeHidden()
})
When('{word} undoes the last edit', async ({ page }, side) =>
  page.keyboard.press(side === 'Teal' ? 'z' : 'm'),
)
When("I tap Teal's canvas once", async ({ page }) => {
  await page.locator('#left canvas').click()
  await sleep(400)
})
When('I watch the replay and seek to the end', async ({ page }) => {
  await btn(page, 'watch')
  const slider = page.locator('#recording input')
  await slider.fill((await slider.getAttribute('max'))!)
})
Then('the last replay animal is a bee', async ({ page }) =>
  expect(page.locator('#recording span')).toContainText('Bee'),
)
When('I rewind the replay', async ({ page }) => page.locator('#recording input').fill('0'))
Then('I see the opening scoreboard', async ({ page }) =>
  expect(page.locator('#recording span')).toHaveText('0.0 s · Battle'),
)
When('I load a real GPU-backed table and draw the {word}', async ({ page, browser }, animal) => {
  const table = await browser.newPage()
  state(page).phones.push(table)
  const ready = table.waitForResponse((r) => r.url().endsWith('/health'))
  await table.goto(api!)
  await ready
  await btn(table, 'battle')
  const read = table.waitForResponse((r) => r.url().endsWith('/read'))
  await sketch(table, 'Teal', animal)
  expect((await (await read).json())[0][0]).toBe(animal)
})
Then('the {word} label comes back from the real model', async ({ page }, name) =>
  expect(state(page).phones[0].locator('#left .name')).toHaveText(name),
)
Then('it can be deployed without selecting a label', async ({ page }) => {
  const table = state(page).phones[0]
  await table.locator('#left .deploy').click()
  await expect(table.locator('#left .slots')).toHaveText('●○○')
  await table.close()
})
When('I browse the new animals', async ({ page }) => {
  await btn(page, 'guide')
  await page.getByRole('button', { name: 'New', exact: true }).click()
})
Then('the guide lists the expansion animals', async ({ page }) => {
  expect(roster).toHaveLength(50)
  await expect(page.locator('.grid button:visible')).toHaveText(roster.slice(15).map((s) => s.name))
})
When('I open my drawings', async ({ page }) => page.getByText('My drawings', { exact: true }).click())
Then('the guide shows an empty collection', async ({ page }) => {
  await expect(page.locator('.grid button:visible')).toHaveCount(0)
  await expect(page.locator('#details')).toContainText('deployed drawings')
})
When('I try a practice clash against a bee in the forest', async ({ page }) => {
  await page.getByLabel('Practice opponent').selectOption({ label: 'Bee' })
  await page.getByLabel('Practice habitat').selectOption({ label: 'Forest' })
  await btn(page, 'playback')
  await advance(page, 6)
})
Then('the bee wins the practice clash', async ({ page }) =>
  expect(page.locator('.outcome')).toContainText('Bee wins'),
)
When('I compare a careful cat with a rushed cat', async ({ page }) => {
  await btn(page, 'g15')
  await page.getByLabel('Practice opponent').selectOption({ label: 'Cat' })
  await page.getByLabel('Practice habitat').selectOption({ label: 'Marsh' })
  await page.getByLabel('Teal quality').fill('89')
  await page.getByLabel('Coral quality').fill('15')
})
Then('the practice replay preserves both qualities and the habitat', async ({ page }) => {
  const promise = page.waitForEvent('download')
  await page.locator('.saveFight').click()
  const data = JSON.parse(readFileSync((await (await promise).path())!, 'utf8'))
  expect(data.habitat).toBe(3)
  expect(data.log.map((order: any) => order.quality)).toEqual([0.89, 0.15])
  expect(data.log.map((order: any) => order.species)).toEqual([15, 15])
})
Given('I have completed four chapters', async ({ page }) =>
  page.evaluate(() => localStorage.setItem('sw-v1', JSON.stringify({ progress: 4 }))),
)
Then('the canopy and two more chapters are open', async ({ page }) => {
  await expect(page.locator('#ch4')).toBeEnabled()
  await expect(page.locator('#ch5')).toBeEnabled()
  await expect(page.locator('#ch6')).toBeEnabled()
  await expect(page.locator('#ch7')).toBeDisabled()
  await btn(page, 'ch4')
  await advance(page, 7)
  await expect(page.locator('#right .name')).toHaveText('Bat')
})

Then('each new illustration is recognized as the advertised species', async ({ request }) => {
  for (const [i, species] of roster.entries()) {
    const name = species.name.toLowerCase()
    const rows = await (await request.post(api + '/read', { data: { ink: examples[i] } })).json()
    expect(rows[0]?.[0], name).toBe(name)
    expect(rows[0][1]).toBeGreaterThanOrEqual(0.22)
  }
})
When('{word} draws at {int} percent of the field', async ({ page }, side, height) =>
  sketch(page, side, 'frog', height / 100),
)
Then('{word} sees the guess above the sketch', async ({ page }, side) => {
  const root = pad(page, side)
  await expect(root.locator('.name')).toHaveText('Frog')
  const tag = (await root.locator('.tag').boundingBox())!
  const top = await root.locator('canvas').evaluate((node) => {
    const c = node as HTMLCanvasElement
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
    const i = data.findIndex((v, k) => k % 4 === 3 && v > 0)
    return c.getBoundingClientRect().top + (Math.floor(i / (4 * c.width)) * c.clientHeight) / c.height
  })
  expect(tag.y + tag.height).toBeLessThan(top)
  expect(top - tag.y - tag.height).toBeLessThan(16)
})
Then('the fighter is near {int} percent of the field', async ({ page }, height) => {
  // The live canvas contains only the animal, its shadow and its health bar.
  const center = await page.locator('#field').evaluate((node) => {
    const c = node as HTMLCanvasElement
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
    let sum = 0,
      n = 0
    for (let i = 3; i < data.length; i += 4)
      if (data[i]) {
        sum += Math.floor(i / 4 / c.width)
        n++
      }
    return (sum * 100) / n / c.height
  })
  expect(Math.abs(center - height)).toBeLessThan(8)
})

Then('{word} sees the guess {string} at {int} percent', async ({ page }, side, name, pct) => {
  const root = pad(page, side)
  await expect(root.locator('.name')).toHaveText(name)
  await expect(root.locator('.confidence')).toHaveText('(' + pct + '%)')
  await expect(root.locator('.spinner')).toBeHidden()
})
Then('{word} sees three stat bars', async ({ page }, side) => {
  const meters = pad(page, side).getByRole('meter')
  await expect(meters).toHaveCount(3)
  for (const meter of await meters.all()) {
    expect(Number(await meter.getAttribute('aria-valuenow'))).toBeGreaterThan(0)
    await expect(meter).toBeVisible()
  }
})
Then('{word} sees no stat bars', async ({ page }, side) =>
  expect(pad(page, side).locator('.bars')).toBeHidden(),
)
Then('{word} sees a retry indicator', async ({ page }, side) =>
  expect(pad(page, side).locator('.msg')).toHaveText('Retrying…'),
)
Then('{word} keeps the last guess while reading', async ({ page }, side) => {
  const root = pad(page, side)
  await expect(root.locator('.spinner')).toBeVisible()
  await expect(root.locator('.name')).toHaveText('Bee')
  await expect(root.locator('.deploy')).toBeDisabled()
})
async function rivalPixels(page: Page) {
  return page.locator('#right canvas').evaluate((node) => {
    const c = node as HTMLCanvasElement
    const rgba = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
    let n = 0
    for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) n++
    return n
  })
}
Then('the rival has started a sketch', async ({ page }) => {
  const n = await rivalPixels(page)
  expect(n).toBeGreaterThan(0)
  state(page).image = String(n)
  await expect(page.locator('#right .tag')).toBeHidden()
})
Then('the rival has drawn more ink', async ({ page }) => {
  expect(await rivalPixels(page)).toBeGreaterThan(Number(state(page).image))
})
Then('the rival sketch is unchanged', async ({ page }) => {
  expect(await rivalPixels(page)).toEqual(Number(state(page).image))
})

async function inkFoot(page: Page, selector: string) {
  return page.locator(selector).evaluate((node) => {
    const c = node as HTMLCanvasElement,
      r = c.getBoundingClientRect()
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
    let left = c.width,
      right = 0,
      bottom = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 180 || data[i] > 55 || data[i + 1] > 80 || data[i + 2] > 75) continue
      const x = (i / 4) % c.width
      left = Math.min(left, x)
      right = Math.max(right, x)
      bottom = Math.max(bottom, Math.floor(i / 4 / c.width))
    }
    if (right <= left) throw Error('Expected a visible ink outline')
    return {
      x: r.left + ((left + right) * r.width) / (2 * c.width),
      y: r.top + (bottom * r.height) / c.height,
      w: ((right - left) * r.width) / c.width,
    }
  })
}
When('{word} draws a bee at {int} percent across their half', async ({ page }, side, x) => {
  await sketch(page, side, 'bee', 0.43, x / 100)
  await expect(pad(page, side).locator('.deploy')).toBeEnabled()
  state(page).foot = await inkFoot(page, side === 'Teal' ? '#left canvas' : '#right canvas')
})
Then('the launch shrinks around the same feet', async ({ page }) => {
  const original = state(page).foot!
  await advance(page, 0.135)
  const launched = await inkFoot(page, '#field')
  expect(launched.w).toBeLessThan(original.w - 5)
  expect(Math.abs(original.x - launched.x)).toBeLessThan(3)
  expect(Math.abs(original.y - launched.y)).toBeLessThan(4)
})
Given('reduced motion is enabled', async ({ page }) => {
  await btn(page, 'options')
  await page.check('#reduced')
  await btn(page, 'close')
})
When('I watch the final stroke', async ({ page }) => {
  await advance(page, 9.5)
  state(page).foot = await inkFoot(page, '#right canvas')
  await advance(page, 0.27)
})

When('I inspect {word} fighting {word} in practice', async ({ page }, attacker, defender) => {
  const id = roster.findIndex((s) => s.name === attacker)
  await btn(page, 'guide')
  await btn(page, 'g' + id)
  await page.getByLabel('Practice opponent').selectOption({ label: defender })
  const g = new Game()
  for (const [side, species] of [id, roster.findIndex((s) => s.name === defender)].entries()) {
    g.submit({ side, species, seq: 0, lane: 1, quality: 0.5, anatomy: 0 })
  }
  while (g.tick < 600 && !g.events.some((e) => e.kind === 'hit')) g.step()
  expect(g.tick).toBeLessThan(600)
  state(page).impact = g.tick
})
async function impactFrame(page: Page, delta: number) {
  await page.locator('.preview input').fill(String(state(page).impact! + delta))
  return page.locator('.preview canvas').evaluate((node) => {
    const c = node as HTMLCanvasElement
    const data = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
    let flash = 0
    for (let i = 0; i < data.length; i += 4)
      if (data[i] === 255 && data[i + 1] === 203 && data[i + 2] === 57) flash++
    return { flash, image: c.toDataURL() }
  })
}
Then('the first hit shows a contact flash', async ({ page }) => {
  expect((await impactFrame(page, -1)).flash).toBe(0)
  const hit = await impactFrame(page, 0)
  expect(hit.flash).toBeGreaterThan(50)
  state(page).image = hit.image
})
Then('rewinding and replaying reproduces that impact', async ({ page }) => {
  await impactFrame(page, -5)
  expect((await impactFrame(page, 0)).image === state(page).image).toBe(true)
})
