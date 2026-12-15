import { defineConfig } from '@playwright/test'
import { app, appName } from './apps.ts'

// one example app per run (E2E_APP), against its production build, served by its own start script. build it first:
// `vlt run build` at the root. the browser is Playwright's own, or PLAYWRIGHT_CHROMIUM_PATH
const { dir, port: defaultPort } = app()
const port = Number(process.env.E2E_PORT ?? defaultPort)
// a host other than localhost (and a port other than the app's own), so a link or origin that defaults to
// localhost:<default> can't pass by accident. 127.0.0.2 is loopback on linux; E2E_HOST overrides it
const host = process.env.E2E_HOST ?? '127.0.0.2'
const origin = `http://${host}:${port}`
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH

export default defineConfig({
  testDir: 'tests',
  // one server, one in-memory store: run serially so stock, carts and orders don't race
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: { baseURL: origin, launchOptions: { executablePath } },
  metadata: { app: appName },
  webServer: {
    command: `vlt run start`,
    cwd: `../../${dir}`,
    // the server binds that host only. ORIGIN is SvelteKit adapter-node's public origin, AFFORDANCES_ORIGIN the graph
    // adapters' configured origin (ahead of astro's site), as a deploy sets them; an app that reads neither ignores it
    env: { HOST: host, PORT: String(port), ORIGIN: origin, AFFORDANCES_ORIGIN: origin },
    url: origin,
    // never test a server that was already listening: it could be another build's
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
