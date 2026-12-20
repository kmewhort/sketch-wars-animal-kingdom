import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { examples } from '../web/src/ink.ts'
const url = process.env.URL || 'http://127.0.0.1:8094'
const b = await chromium.launch({ channel: 'chrome', args: ['--disable-dev-shm-usage'] })
const p = await b.newPage({ viewport: { width: 1400, height: 840 } })
const errors = []
p.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
const click = (s) => p.locator(s).click({ timeout: 4500 })
const shot = (name) => p.screenshot({ path: 'reports/' + name + '.jpg', quality: 85 })
mkdirSync('reports', { recursive: true })
try {
  await p.goto(url)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(600)
  await shot('home')
  await click('#battle')
  await shot('battle')
  async function draw(page, selector, ink) {
    await page.locator(selector).evaluate((c, ink) => {
      const r = c.getBoundingClientRect()
      c.setPointerCapture = () => {}
      let first = ink[0][0].t
      for (const s of ink) {
        function dispatch(kind, q) {
          const e = new PointerEvent(kind, {
            bubbles: true,
            pointerId: 5,
            pointerType: 'pen',
            clientX: r.left + (q.x * r.width) / 256,
            clientY: r.top + (q.y * r.height) / 256,
          })
          Object.defineProperty(e, 'timeStamp', { value: q.t - first })
          c.dispatchEvent(e)
        }
        s.forEach((q, i) => dispatch(i ? 'pointermove' : 'pointerdown', q))
        dispatch('pointerup', s.at(-1))
      }
    }, ink)
    await page.waitForTimeout(650)
  }
  const readings = []
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) {
    await click('#left .tools button:last-child')
    await draw(p, '#left canvas', examples[i])
    const name = await p.locator('#left .name').innerText()
    readings.push(name)
    if (i === 1) await shot('drawing')
  }
  console.log('Template guesses:', readings.join(', '))
  const id = readings.findIndex((n) => !['More ink?', 'Retrying…', 'Reading…', 'Drawing…'].includes(n))
  assert(id >= 0)
  await click('#left .tools button:last-child')
  await Promise.all(['#left', '#right'].map((side) => draw(p, side + ' canvas', examples[id])))
  await click('#left .deploy')
  await click('#right .deploy')
  await p.waitForTimeout(4200)
  await shot('actors')
  await click('#pause')
  await click('#exit')
  await click('#lab')
  await click('#generate')
  await p.waitForTimeout(2700)
  await shot('lab')
  console.log('paint', await p.locator('#hint').innerText())
  await click('#close')
  await click('#solo')
  await click('#ch0')
  await p.waitForTimeout(600)
  await shot('solo')
  await click('#pause')
  await click('#exit')
  await click('#phones')
  await p.waitForFunction(() => document.getElementById('link').textContent.includes('join'), null, {
    timeout: 3000,
  })
  const phone = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  phone.on('pageerror', (e) => errors.push(e.message))
  await phone.goto(await p.locator('#link').innerText())
  await click('#begin')
  await p.waitForTimeout(950)
  await draw(phone, '#left canvas', examples[id])
  await phone.locator('.deploy').first().click({ timeout: 3000 })
  await p.waitForTimeout(950)
  assert.equal(await p.locator('#left .slots').textContent(), '●○○')
  await phone.close()
  assert.deepEqual(errors, [])
  console.log('Browser OK')
} finally {
  await b.close()
}
