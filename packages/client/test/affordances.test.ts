// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { MEDIA_TYPE, type Graph } from '@affordances/protocol'
import { affordance, createAffordancesClient, type ModelContextTool } from '../src/index.ts'

const action = (name: string, extra: Partial<Graph['actions'][number]> = {}) => ({
  name,
  description: `${name} it`,
  input: { type: 'object' },
  expose: 'session' as const,
  available: true,
  ...extra,
})

const graphFor = (page: string): Graph => ({
  v: '0',
  page,
  route: page,
  entities: {},
  actions: [
    action('addToCart'),
    action('lookup', { readOnly: true }),
    action('placeOrder', { expose: 'confirm' }),
    action('notify', { available: false, reason: 'Sign in' }),
  ],
})

const graphResponse = (page: string) =>
  new Response(JSON.stringify(graphFor(page)), { headers: { 'content-type': MEDIA_TYPE } })

// the registered tools, live: abort removes one, as the browser would
let tools: Map<string, ModelContextTool>
let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  tools = new Map()
  ;(document as { modelContext?: unknown }).modelContext = {
    registerTool: (tool: ModelContextTool, { signal }: { signal: AbortSignal }) => {
      tools.set(tool.name, tool)
      signal.addEventListener(
        'abort',
        () => tools.get(tool.name) === tool && tools.delete(tool.name),
      )
    },
  }
  fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    if (init.method !== 'POST') return graphResponse(url)
    const body = JSON.parse(init.body as string)
    if (body.action === 'placeOrder' && !body.confirm)
      return Response.json({
        ok: false,
        error: { code: 'confirm_required', message: 'Order 1 item' },
      })
    return Response.json({ ok: true, changed: { cart: { count: 1 } } })
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
  delete (document as { modelContext?: unknown }).modelContext
})

// lets every pending fetch and its json settle
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
const posts = () =>
  fetchMock.mock.calls.filter(([, i]) => i?.method === 'POST').map(([url, i]) => ({ url, ...i }))

test('nothing touches the network or WebMCP until connect', async () => {
  const affordances = createAffordancesClient({ path: '/products/tee' })
  affordances.setPath('/cart')
  await settle()
  expect(fetchMock).not.toHaveBeenCalled()
  expect(tools.size).toBe(0)
  expect(affordances.get()).toEqual({ graph: null, lastDelta: null })
})

test('connect loads the graph and registers every available action; disconnect unregisters', async () => {
  const affordances = createAffordancesClient({ path: '/products/tee' })
  const disconnect = affordances.connect()
  await settle()
  expect(fetchMock).toHaveBeenCalledWith(
    '/products/tee',
    expect.objectContaining({ headers: { accept: MEDIA_TYPE } }),
  )
  expect(affordances.get().graph).toEqual(graphFor('/products/tee'))
  expect([...tools.keys()].toSorted()).toEqual(['addToCart', 'lookup', 'placeOrder'])
  expect(tools.get('lookup')!.annotations).toEqual({ readOnlyHint: true, consequentialHint: false })
  expect(tools.get('placeOrder')!.annotations).toEqual({
    readOnlyHint: false,
    consequentialHint: true,
  })
  disconnect()
  expect(tools.size).toBe(0)
  // the graph is kept, so connecting again (a remount) registers at once
  affordances.connect()
  expect(tools.size).toBe(3)
})

test('a new path loads its graph, and a slower response for the old one never lands', async () => {
  let release: (() => void) | undefined
  fetchMock.mockImplementationOnce(
    (url: string, init: RequestInit) =>
      new Promise((resolve, reject) => {
        release = () => resolve(graphResponse(url))
        init.signal?.addEventListener('abort', () =>
          reject(new DOMException('aborted', 'AbortError')),
        )
      }),
  )
  const affordances = createAffordancesClient({ path: '/slow' })
  affordances.connect()
  affordances.setPath('/fast')
  await settle()
  release?.()
  await settle()
  expect(affordances.get().graph?.page).toBe('/fast')
})

test('a page without a graph clears it and its tools', async () => {
  const affordances = createAffordancesClient({ path: '/products/tee' })
  affordances.connect()
  await settle()
  fetchMock.mockImplementationOnce(async () => new Response('<html></html>'))
  affordances.setPath('/about')
  await settle()
  expect(affordances.get().graph).toBeNull()
  expect(tools.size).toBe(0)
})

test('subscribe calls at once and on every change, and get is stable in between', async () => {
  const affordances = createAffordancesClient({ path: '/products/tee' })
  const seen: unknown[] = []
  const unsubscribe = affordances.subscribe((state) => seen.push(state))
  expect(seen).toEqual([{ graph: null, lastDelta: null }])
  affordances.connect()
  await settle()
  expect(seen).toHaveLength(2)
  expect(affordances.get()).toBe(affordances.get())
  expect(affordances.get()).toBe(seen[1])
  unsubscribe()
  await affordances.call('addToCart')
  expect(seen).toHaveLength(2)
})

test('tools call the page endpoint and report the delta', async () => {
  const onDelta = vi.fn()
  const affordances = createAffordancesClient({ path: '/products/tee', onDelta })
  affordances.connect()
  await settle()
  const result = await tools.get('addToCart')!.execute({ sku: 'M' }, {})
  expect(JSON.parse(result as string)).toEqual({ ok: true, changed: { cart: { count: 1 } } })
  expect(onDelta).toHaveBeenCalledWith({ ok: true, changed: { cart: { count: 1 } } })
  expect(affordances.get().lastDelta).toEqual({ ok: true, changed: { cart: { count: 1 } } })
  const [post] = posts()
  expect(post!.url).toBe('/products/tee')
  expect(post!.headers).toEqual({ 'content-type': MEDIA_TYPE, accept: MEDIA_TYPE })
  expect(JSON.parse(post!.body as string)).toEqual({ action: 'addToCart', input: { sku: 'M' } })
})

test('a call from the UI says so in a header; an agent call has none', async () => {
  const affordances = createAffordancesClient({ path: '/products/tee' })
  await affordances.call('addToCart', { sku: 'M' }, { via: 'ui' })
  await affordances.call('addToCart', { sku: 'M' })
  const [ui, agent] = posts()
  expect(ui!.headers).toEqual({
    'content-type': MEDIA_TYPE,
    accept: MEDIA_TYPE,
    'x-affordances-via': 'ui',
  })
  expect(JSON.parse(ui!.body as string)).toEqual({ action: 'addToCart', input: { sku: 'M' } })
  expect(agent!.headers).not.toHaveProperty('x-affordances-via')
})

test('confirm actions ask the person, then resend with confirm: true', async () => {
  const confirm = vi.fn(async () => true)
  const affordances = createAffordancesClient({ path: '/checkout', confirm })
  const delta = await affordances.call('placeOrder', {})
  expect(confirm).toHaveBeenCalledWith('Order 1 item')
  expect(delta.ok).toBe(true)
  expect(posts().map((p) => JSON.parse(p.body as string))).toEqual([
    { action: 'placeOrder', input: {} },
    { action: 'placeOrder', input: {}, confirm: true },
  ])
})

test('a confirmed retry goes to the page that asked, even after navigating while deciding', async () => {
  let approve: ((ok: boolean) => void) | undefined
  const affordances = createAffordancesClient({
    path: '/orders?id=1',
    confirm: () => new Promise<boolean>((resolve) => (approve = resolve)),
  })
  const delta = affordances.call('placeOrder', {})
  await settle()
  affordances.setPath('/orders?id=2')
  approve?.(true)
  await delta
  // a call started after navigating goes to the new page
  await affordances.call('addToCart')
  expect(posts().map((p) => [p.url, JSON.parse(p.body as string).confirm ?? false])).toEqual([
    ['/orders?id=1', false],
    ['/orders?id=1', true],
    ['/orders?id=2', false],
  ])
})

test('a declined confirm sends nothing more', async () => {
  const affordances = createAffordancesClient({ path: '/checkout', confirm: () => false })
  const delta = await affordances.call('placeOrder', {})
  expect(delta.error?.code).toBe('confirm_required')
  expect(posts()).toHaveLength(1)
})

test('endpoint maps the page to where its graph and calls go', async () => {
  const affordances = createAffordancesClient({
    path: '/about',
    endpoint: (path) => `${path}?affordances=1`,
  })
  affordances.connect()
  await settle()
  await affordances.call('addToCart')
  expect(fetchMock.mock.calls.map(([url, init]) => [init?.method ?? 'GET', url])).toEqual([
    ['GET', '/about?affordances=1'],
    ['POST', '/about?affordances=1'],
    ['GET', '/about?affordances=1'],
  ])
})

test('no modelContext: the graph still loads, nothing registers, nothing throws', async () => {
  delete (document as { modelContext?: unknown }).modelContext
  const affordances = createAffordancesClient({ path: '/products/tee' })
  affordances.connect()
  await settle()
  expect(affordances.get().graph).not.toBeNull()
  expect(tools.size).toBe(0)
})

test('affordance() gives the marker attributes, with input only when there is one', () => {
  expect(affordance('addToCart')).toEqual({ 'data-affordances-action': 'addToCart' })
  expect(affordance('addToCart', { sku: 'TEE-M' })).toEqual({
    'data-affordances-action': 'addToCart',
    'data-affordances-input': '{"sku":"TEE-M"}',
  })
})

test('setHandlers swaps both handlers for calls already registered as tools', async () => {
  const first = vi.fn()
  const affordances = createAffordancesClient({ path: '/checkout', onDelta: first })
  affordances.connect()
  await settle()
  const confirm = vi.fn(async () => true)
  const onDelta = vi.fn()
  affordances.setHandlers({ onDelta, confirm })
  await tools.get('placeOrder')!.execute({}, {})
  expect(confirm).toHaveBeenCalledWith('Order 1 item')
  expect(onDelta).toHaveBeenCalledOnce()
  expect(first).not.toHaveBeenCalled()
})
