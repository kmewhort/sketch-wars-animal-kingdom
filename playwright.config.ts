import { defineConfig } from '@playwright/test'
import { defineBddConfig } from 'playwright-bdd'
const testDir = defineBddConfig({ features: 'e2e/features/*.feature', steps: 'e2e/steps.ts' })
export default defineConfig({
  testDir,
  workers: 2,
  timeout: 45000,
  retries: 0,
  fullyParallel: true,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'reports/bdd' }],
    ['json', { outputFile: 'reports/e2e.json' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:18194',
    browserName: 'chromium',
    channel: 'chrome',
    viewport: { width: 1320, height: 820 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 6500,
  },
  webServer: {
    command: 'node --experimental-strip-types services/host.mjs',
    env: { PORT: '18194', HOST: '127.0.0.1', SKETCH_PYTHON: '' },
    url: 'http://127.0.0.1:18194/health',
    reuseExistingServer: false,
  },
})
