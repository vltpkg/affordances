import { defineConfig } from '@playwright/test'
import { app, appName } from './apps.ts'

// one example app per run (E2E_APP), against its production build, served by its own start script. build it first:
// `vlt run build` at the root. the browser is Playwright's own, or PLAYWRIGHT_CHROMIUM_PATH
const { dir, port: defaultPort } = app()
const port = Number(process.env.E2E_PORT ?? defaultPort)
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH

export default defineConfig({
  testDir: 'tests',
  // one server, one in-memory store: run serially so stock, carts and orders don't race
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${port}`, launchOptions: { executablePath } },
  metadata: { app: appName },
  webServer: {
    command: `vlt run start`,
    cwd: `../../${dir}`,
    // ORIGIN is SvelteKit adapter-node's public origin; the others ignore it
    env: { PORT: String(port), ORIGIN: `http://localhost:${port}` },
    url: `http://localhost:${port}`,
    // never test a server that was already listening: it could be another build's
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
