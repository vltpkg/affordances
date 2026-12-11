// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref, type Component } from 'vue'
import { MEDIA_TYPE, type Graph } from '@affordances/protocol'
import {
  AffordancesProvider,
  useAffordances,
  type AffordancesProviderProps,
  type ModelContextTool,
} from '../src/index.ts'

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

// mounts the provider around a probe that reads useAffordances
const mount = async (props: AffordancesProviderProps, probe?: Component) => {
  const app = createApp({
    render: () => h(AffordancesProvider, props, { default: () => (probe ? h(probe) : null) }),
  })
  app.mount(document.createElement('div'))
  await settle()
  return app
}

test('registers every available action as a tool once mounted, and unregisters on unmount', async () => {
  const app = await mount({ path: '/products/tee' })
  expect([...tools.keys()].toSorted()).toEqual(['addToCart', 'lookup', 'placeOrder'])
  expect(tools.get('placeOrder')!.annotations).toEqual({
    readOnlyHint: false,
    consequentialHint: true,
  })
  expect(fetchMock).toHaveBeenCalledWith(
    '/products/tee',
    expect.objectContaining({ headers: { accept: MEDIA_TYPE } }),
  )
  app.unmount()
  expect(tools.size).toBe(0)
})

test('useAffordances gives the graph as a shallow ref, and follows the path', async () => {
  let seen: ReturnType<typeof useAffordances> | undefined
  const path = ref('/products/tee')
  const app = createApp({
    render: () =>
      h(
        AffordancesProvider,
        { path: path.value },
        {
          default: () =>
            h(
              defineComponent({
                setup: () => {
                  seen = useAffordances()
                  return () => null
                },
              }),
            ),
        },
      ),
  })
  app.mount(document.createElement('div'))
  await settle()
  expect(seen!.graph.value).toEqual(graph)
  path.value = '/cart'
  await nextTick()
  await settle()
  expect(fetchMock).toHaveBeenLastCalledWith(
    '/cart',
    expect.objectContaining({ headers: { accept: MEDIA_TYPE } }),
  )
  app.unmount()
})

test('useAffordances outside a provider says so', () => {
  const app = createApp({ setup: () => (useAffordances(), () => null) })
  app.config.warnHandler = () => {}
  expect(() => app.mount(document.createElement('div'))).toThrow('needs an <AffordancesProvider>')
})

test('decision 8, pinned through the binding: a WebMCP tool never sends the UI marker, its confirmed retry included', async () => {
  const confirm = vi.fn(async () => true)
  await mount({ path: '/checkout', confirm })
  const result = await tools.get('placeOrder')!.execute({}, {})
  expect(confirm).toHaveBeenCalledWith('Order 1 item')
  expect(JSON.parse(result as string)).toMatchObject({ ok: true })
  expect(posts().map((p) => JSON.parse(p.body as string))).toEqual([
    { action: 'placeOrder', input: {} },
    { action: 'placeOrder', input: {}, confirm: true },
  ])
  for (const post of posts()) expect(post.headers).not.toHaveProperty('x-affordances-via')
})

test("a person's call: { via: 'ui' } sends the marker, never confirms, and onDelta gets the redirect", async () => {
  ran = 'ui'
  const confirm = vi.fn(async () => true)
  const onDelta = vi.fn()
  let call: ReturnType<typeof useAffordances>['call'] | undefined
  await mount(
    { path: '/checkout', confirm, onDelta },
    defineComponent({ setup: () => ((call = useAffordances().call), () => null) }),
  )
  await call!('placeOrder', {}, { via: 'ui' })
  expect(posts()).toHaveLength(1)
  expect(posts()[0]!.headers).toHaveProperty('x-affordances-via', 'ui')
  expect(confirm).not.toHaveBeenCalled()
  expect(onDelta).toHaveBeenCalledWith({ ok: true, redirect: '/account/orders' })
})

test('a UI call the endpoint ran under agent rules: warned once in development, never retried with confirm', async () => {
  ran = 'agent'
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const confirm = vi.fn(async () => true)
  let call: ReturnType<typeof useAffordances>['call'] | undefined
  await mount(
    { path: '/checkout', confirm },
    defineComponent({ setup: () => ((call = useAffordances().call), () => null) }),
  )
  const delta = await call!('placeOrder', {}, { via: 'ui' })
  await call!('placeOrder', {}, { via: 'ui' })
  expect(delta.error?.code).toBe('confirm_required')
  expect(confirm).not.toHaveBeenCalled()
  expect(posts()).toHaveLength(2)
  expect(warn).toHaveBeenCalledOnce()
  warn.mockRestore()
})

test('changed props reach the client without re-registering the tools', async () => {
  const first = vi.fn()
  const second = vi.fn()
  const handler = ref(first)
  const app = createApp({
    render: () => h(AffordancesProvider, { path: '/products/tee', onDelta: handler.value }),
  })
  app.mount(document.createElement('div'))
  await settle()
  const tool = tools.get('addToCart')
  handler.value = second
  await nextTick()
  // the same registration: a prop change doesn't re-register (a call does, as it reloads the graph)
  expect(tools.get('addToCart')).toBe(tool)
  await tool!.execute({ sku: 'M' }, {})
  expect(first).not.toHaveBeenCalled()
  expect(second).toHaveBeenCalledOnce()
  app.unmount()
})
