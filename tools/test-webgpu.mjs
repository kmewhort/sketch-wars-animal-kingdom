import { chromium } from 'playwright'
import { examples } from '../web/src/ink.ts'
import { roster } from '../packages/sim/content.ts'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--enable-unsafe-webgpu',
    '--enable-features=Vulkan',
    '--use-angle=vulkan',
    '--disable-vulkan-surface',
  ],
})
try {
  const page = await browser.newPage()
  page.on('console', (m) => console.log(m.text().slice(0, 300)))
  page.on('pageerror', (e) => console.log(e.message))
  await page.goto(process.env.URL || 'http://127.0.0.1:8094/')
  const result = await page.evaluate(async (examples) => {
    let submissions = 0
    const submit = GPUQueue.prototype.submit
    GPUQueue.prototype.submit = function (...args) {
      submissions++
      return submit.apply(this, args)
    }
    const reader = await import('/animal-model/reader.mjs')
    const vendor = await reader.loadGPU()
    submissions = 0
    const rows = []
    for (const ink of examples) {
      const start = performance.now()
      const out = await reader.localGPU()(ink)
      rows.push([out[0], performance.now() - start])
    }
    return { rows, submissions, vendor }
  }, examples)
  console.log(result.vendor, result.submissions, 'GPU submissions', result.rows.length, 'drawings')
  assert.ok(result.submissions > 0)
  let max = 0
  for (const [i, [row, ms]] of result.rows.entries()) {
    const response = await page.request.post((process.env.REF || 'http://127.0.0.1:8094') + '/read', {
      data: { ink: examples[i] },
    })
    const [ref] = await response.json()
    console.log(roster[i].name, row, ref, ms)
    assert.equal(row?.[0], ref?.[0])
    assert.equal(row?.[0], roster[i].name.toLowerCase())
    if (ref) max = Math.max(max, Math.abs(row[1] - ref[1]))
  }
  console.log(
    'max score error',
    max,
    'median ms',
    result.rows.map((x) => x[1]).sort((a, b) => a - b)[Math.floor(result.rows.length / 2)],
  )
  assert.ok(max < 0.003)
} finally {
  await browser.close()
}
