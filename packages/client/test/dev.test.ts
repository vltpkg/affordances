// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest'
import { MEDIA_TYPE } from '@affordances/protocol'
import { affordance, createAffordancesClient } from '../src/index.ts'
import { mountDevtools } from '../src/dev.ts'

const graph = {
  v: '0',
  page: '/',
  route: '/',
  entities: {},
  actions: [
    { name: 'addToCart', description: 'Add', input: {}, expose: 'session', available: true },
    {
      name: 'notify',
      description: 'Notify',
      input: {},
      expose: 'session',
      available: false,
      reason: 'Sign in',
    },
  ],
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))
const toggle = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', altKey: true }))

// every overlay a test mounts, unmounted after it, so no shortcut outlives its test
const mounted: (() => void)[] = []
const mount = (...args: Parameters<typeof mountDevtools>) => mounted.push(mountDevtools(...args))

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

const setup = async () => {
  vi.stubGlobal(
    'fetch',
    async () => new Response(JSON.stringify(graph), { headers: { 'content-type': MEDIA_TYPE } }),
  )
  const affordances = createAffordancesClient({ path: '/' })
  affordances.connect()
  await settle()
  return affordances
}

test('⌥A toggles the overlay in its container, which reports the page graph', async () => {
  const affordances = await setup()
  const container = document.createElement('div')
  document.body.append(container)
  const unmount = mountDevtools(affordances, { container })
  expect(container.querySelector('[data-affordances-devtools]')).toBeNull()
  toggle()
  expect(container.querySelector('[data-affordances-devtools]')).not.toBeNull()
  expect(container.textContent).toContain('/ · 2 actions')
  expect(container.textContent).toContain('Call an action to see its delta.')
  toggle()
  expect(container.querySelector('[data-affordances-devtools]')).toBeNull()
  // unmounting removes the shortcut too
  unmount()
  toggle()
  expect(container.querySelector('[data-affordances-devtools]')).toBeNull()
})

test('outlines wrapped and spread controls, with the reason when unavailable', async () => {
  const affordances = await setup()
  // a display: contents wrapper is measured by what's inside it; a spread control is measured itself
  const wrapper = document.createElement('span')
  wrapper.setAttribute('data-affordances-action', 'addToCart')
  wrapper.style.display = 'contents'
  wrapper.append(document.createElement('button'))
  const spread = document.createElement('button')
  for (const [name, value] of Object.entries(affordance('notify'))) spread.setAttribute(name, value)
  document.body.append(wrapper, spread)
  const rect = { top: 10, left: 20, right: 120, bottom: 40, width: 100, height: 30 }
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([rect] as never)

  mount(affordances)
  toggle()
  await settle()
  const overlay = document.querySelector('[data-affordances-devtools]')!
  expect(overlay.textContent).toContain('2 on screen')
  expect(overlay.textContent).toContain('addToCart')
  expect(overlay.textContent).toContain('notify · Sign in')
})

test("the overlay's own redraws don't make it redraw again", async () => {
  const affordances = await setup()
  mount(affordances)
  const frames = vi.spyOn(globalThis, 'requestAnimationFrame')
  toggle()
  await settle()
  const after = frames.mock.calls.length
  await settle()
  expect(frames.mock.calls.length).toBe(after)
})

test('a call shows its delta', async () => {
  const affordances = await setup()
  vi.stubGlobal('fetch', async (_: string, init: RequestInit = {}) =>
    init.method === 'POST'
      ? Response.json({ ok: true, changed: { cart: { count: 1 } } })
      : new Response(JSON.stringify(graph), { headers: { 'content-type': MEDIA_TYPE } }),
  )
  mount(affordances)
  toggle()
  await affordances.call('addToCart')
  await settle()
  expect(document.querySelector('[data-affordances-devtools] pre')!.textContent).toContain(
    '"count": 1',
  )
})
