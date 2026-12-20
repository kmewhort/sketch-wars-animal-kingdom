import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
p.on('pageerror', console.error)
await p.goto(pathToFileURL('dist/index.html').href)
await p.waitForTimeout(1300)
mkdirSync('reports', { recursive: true })
await p.screenshot({ path: 'reports/preview.jpg' })
await p.click('#guide')
await p.screenshot({ path: 'reports/guide.jpg' })
await b.close()
