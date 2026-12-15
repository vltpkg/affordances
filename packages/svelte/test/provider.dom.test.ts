import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { flushSync, mount, unmount } from 'svelte'
import { MEDIA_TYPE, type Delta, type Graph } from '@affordances/protocol'
import type { Affordances, ModelContextTool } from '../src/index.ts'
import Harness from './Harness.svelte'

const action = (name: string, extra: Partial<Graph['actions'][number]> = {}) => ({
  name,
  description: `${name} it`,
  input: { type: 'object' },
  expose: 'session' as const,
  available: true,
  ...extra,
})

const graph: Graph = {
  v: '0',
  page: '/products/tee',
  route: '/products/[slug]',
  entities: { cart: { count: 0 } },
  actions: [
    action('addToCart'),
    action('lookup', { readOnly: true }),
    action('placeOrder', { expose: 'confirm' }),
    action('notify', { available: false, reason: 'Sign in' }),
  ],
}

// the registered tools, live: abort removes one, as the browser would
let tools: Map<string, ModelContextTool>
let fetchMock: ReturnType<typeof vi.fn>
// the endpoint answers in the same shapes in both modes, and says in a header which one ran
let ran: 'ui' | 'agent'
beforeEach(() => {
  tools = new Map()
  ran = 'agent'
  ;(document as { modelContext?: unknown }).modelContext = {
    registerTool: (tool: ModelContextTool, { signal }: { signal: AbortSignal }) => {
      tools.set(tool.name, tool)
      signal.addEventListener(
        'abort',
        () => tools.get(tool.name) === tool && tools.delete(tool.name),
      )
    },
  }
  fetchMock = vi.fn(async (_: string, init: RequestInit = {}) => {
    if (init.method !== 'POST')
      return new Response(JSON.stringify(graph), { headers: { 'content-type': MEDIA_TYPE } })
    const body = JSON.parse(init.body as string)
    const headers = { 'x-affordances-via': ran }
    if (body.action === 'placeOrder' && !body.confirm && ran === 'agent')
      return Response.json(
        { ok: false, error: { code: 'confirm_required', message: 'Order 1 item' } },
        { status: 409, headers },
      )
    if (body.action === 'placeOrder')
      return Response.json({ ok: true, redirect: '/account/orders' }, { headers })
    return Response.json({ ok: true, changed: { cart: { count: 1 } } }, { headers })
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
  delete (document as { modelContext?: unknown }).modelContext
})

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const posts = () =>
  fetchMock.mock.calls.filter(([, i]) => i?.method === 'POST').map(([url, i]) => ({ url, ...i }))

type Control = {
  setPath: (path: string) => void
  setOnDelta: (onDelta: (delta: Delta) => void) => void
}

const start = async (
  initial: {
    path: string
    onDelta?: (delta: Delta) => void
    confirm?: (message: string) => boolean | Promise<boolean>
  },
  devtools = false,
) => {
  const target = document.createElement('div')
  document.body.append(target)
  let affordances: Affordances | undefined
  let control: Control | undefined
  const app = mount(Harness, {
    target,
    props: {
      initial,
      devtools,
      onReady: (a: Affordances) => (affordances = a),
      onControl: (c: Control) => (control = c),
    },
  })
  flushSync()
  await settle()
  flushSync()
  return { app, target, affordances: affordances!, control: control! }
}

test('registers every available action as a tool once mounted, and unregisters on unmount', async () => {
  const { app } = await start({ path: '/products/tee' })
  expect([...tools.keys()].toSorted()).toEqual(['addToCart', 'lookup', 'placeOrder'])
  expect(tools.get('placeOrder')!.annotations).toEqual({
    readOnlyHint: false,
    consequentialHint: true,
  })
  expect(fetchMock).toHaveBeenCalledWith(
    '/products/tee',
    expect.objectContaining({ headers: { accept: MEDIA_TYPE } }),
  )
  unmount(app)
  expect(tools.size).toBe(0)
})

test('getAffordances: the graph is a getter the template follows, and the provider follows the path', async () => {
  const { app, target, affordances, control } = await start({ path: '/products/tee' })
  expect(affordances.graph).toEqual(graph)
  expect(target.querySelector('[data-actions]')!.textContent).toBe('4')
  control.setPath('/cart')
  flushSync()
  await settle()
  expect(fetchMock).toHaveBeenLastCalledWith(
    '/cart',
    expect.objectContaining({ headers: { accept: MEDIA_TYPE } }),
  )
  unmount(app)
})

test('the store contract: subscribe gives { graph, lastDelta } at once and on each change', async () => {
  const { app, affordances } = await start({ path: '/products/tee' })
  const seen: unknown[] = []
  const stop = affordances.subscribe((state) => seen.push(state))
  expect(seen[0]).toEqual({ graph, lastDelta: null })
  await affordances.call('addToCart', { sku: 'M' })
  expect(seen.some((s) => (s as { lastDelta: Delta | null }).lastDelta?.ok)).toBe(true)
  stop()
  unmount(app)
})

test('decision 8, pinned through the binding: a WebMCP tool never sends the UI marker, its confirmed retry included', async () => {
  const confirm = vi.fn(async () => true)
  const { app } = await start({ path: '/checkout', confirm })
  const result = await tools.get('placeOrder')!.execute({}, {})
  expect(confirm).toHaveBeenCalledWith('Order 1 item')
  expect(JSON.parse(result as string)).toMatchObject({ ok: true })
  expect(posts().map((p) => JSON.parse(p.body as string))).toEqual([
    { action: 'placeOrder', input: {} },
    { action: 'placeOrder', input: {}, confirm: true },
  ])
  for (const post of posts()) expect(post.headers).not.toHaveProperty('x-affordances-via')
  unmount(app)
})

test("a person's call: { via: 'ui' } sends the marker, never confirms, and onDelta gets the redirect", async () => {
  ran = 'ui'
  const confirm = vi.fn(async () => true)
  const onDelta = vi.fn()
  const { app, affordances } = await start({ path: '/checkout', confirm, onDelta })
  await affordances.call('placeOrder', {}, { via: 'ui' })
  expect(posts()).toHaveLength(1)
  expect(posts()[0]!.headers).toHaveProperty('x-affordances-via', 'ui')
  expect(confirm).not.toHaveBeenCalled()
  expect(onDelta).toHaveBeenCalledWith({ ok: true, redirect: '/account/orders' })
  unmount(app)
})

test('a UI call the endpoint ran under agent rules: warned once in development, never retried with confirm', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const confirm = vi.fn(async () => true)
  const { app, affordances } = await start({ path: '/checkout', confirm })
  const delta = await affordances.call('placeOrder', {}, { via: 'ui' })
  await affordances.call('placeOrder', {}, { via: 'ui' })
  expect(delta.error?.code).toBe('confirm_required')
  expect(confirm).not.toHaveBeenCalled()
  expect(posts()).toHaveLength(2)
  expect(warn.mock.calls.filter(([m]) => String(m).includes('[affordances]'))).toHaveLength(1)
  warn.mockRestore()
  unmount(app)
})

test('a new onDelta reaches the client without re-registering the tools', async () => {
  const first = vi.fn()
  const second = vi.fn()
  const { app, control } = await start({ path: '/products/tee', onDelta: first })
  const tool = tools.get('addToCart')
  control.setOnDelta(second)
  flushSync()
  expect(tools.get('addToCart')).toBe(tool)
  await tool!.execute({ sku: 'M' }, {})
  expect(first).not.toHaveBeenCalled()
  expect(second).toHaveBeenCalledOnce()
  unmount(app)
})

test('⌥A toggles the devtools overlay, and unmounting removes it', async () => {
  const { app, target } = await start({ path: '/products/tee' }, true)
  expect(target.querySelector('[data-affordances-devtools]')).toBeNull()
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', altKey: true }))
  // the overlay names the route and counts every action, available or not
  expect(target.textContent).toContain('/products/[slug] · 4 actions')
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', altKey: true }))
  expect(target.querySelector('[data-affordances-devtools]')).toBeNull()
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', altKey: true }))
  unmount(app)
  expect(document.querySelector('[data-affordances-devtools]')).toBeNull()
})
