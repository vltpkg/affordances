import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { AFFORDANCES } from '@affordances/core'
import { MEDIA_TYPE } from '@affordances/protocol'
import { isRedirect } from '@sveltejs/kit'
import { afterEach, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { manifestOf, patterns } from '../src/routes.ts'
import { affordances, checkPrerendered } from '../src/vite.ts'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

test("kit's route ids as core's patterns: groups, matchers, optional and rest params", () => {
  expect(patterns('/(shop)/products/[slug]')).toEqual(['/products/[slug]'])
  expect(patterns('/orders/[id=integer]')).toEqual(['/orders/[id]'])
  expect(patterns('/[[lang]]/about')).toEqual(['/[lang]/about', '/about'])
  expect(patterns('/docs/[...rest]')).toEqual(['/docs/[[...rest]]'])
  expect(patterns('/')).toEqual(['/'])
})

// a fresh app, with the modules the plugin's glob would find, and the handle and helpers from one module graph
type Session = { id: string }
const app = async (build: { name?: string; pathsOrigin?: string } = {}) => {
  vi.resetModules()
  const kit = await import('./kit-modules.ts')
  const sveltekit = await import('../src/index.ts')
  const { defineAction, defineState } = sveltekit.createAffordances<Session>({
    auth: (request) => {
      const id = request.headers.get('cookie')?.match(/sid=([^;]+)/)?.[1]
      return id ? { id } : null
    },
  })
  const cart = { count: 0 }
  const state = defineState(() => ({ cart: { count: cart.count } }), { description: 'The cart' })
  const addToCart = defineAction({
    name: 'addToCart',
    description: 'Add a product to the cart',
    input: z.object({ sku: z.string(), quantity: z.coerce.number().int().min(1).default(1) }),
    expose: 'public',
    ui: true,
    run: ({ quantity }, ctx) => {
      cart.count += quantity
      return { via: ctx.via }
    },
    message: ({ input }) => `Added ${input.quantity} × ${input.sku}`,
  })
  const placeOrder = defineAction({
    name: 'placeOrder',
    description: 'Place the order',
    input: z.object({}),
    run: () => sveltekit.redirect('/account/orders'),
  })
  // as an example's addToCart starts a session: a cookie through kit's request event
  const startSession = defineAction({
    name: 'startSession',
    description: 'Start a session',
    input: z.object({}),
    expose: 'public',
    run: () => {
      kit.getRequestEvent().cookies.set('sid', 'new', { path: '/' })
      return {}
    },
  })
  kit.setKit({
    modules: {
      '/src/routes/cart/state.server.ts': { default: state },
      '/src/routes/cart/actions.server.ts': { addToCart, placeOrder, notAnAction: 'x' },
      '/src/routes/(shop)/products/[slug]/actions.server.ts': { addToCart, startSession },
    },
    build,
  })
  const { affordancesHandle } = await import('../src/server.ts')
  return { ...sveltekit, ...kit, affordancesHandle, addToCart, placeOrder, cart }
}

test("the graph files' manifest: each folder's state and actions, on its route's patterns", async () => {
  const { modules } = await app({ name: 'Shop' })
  const manifest = manifestOf(modules, 'Shop')
  expect(manifest.name).toBe('Shop')
  expect(Object.keys(manifest.routes).toSorted()).toEqual(['/cart', '/products/[slug]'])
  expect(manifest.routes['/cart']!.actions.map((action) => action[AFFORDANCES].name)).toEqual([
    'addToCart',
    'placeOrder',
  ])
  expect(manifest.routes['/cart']!.state).toBeDefined()
})

const site = 'http://localhost:3005'
const html = async () =>
  new Response('<html><head></head><body>Cart</body></html>', {
    headers: { 'content-type': 'text/html' },
  })
const eventOf = (url: string, init?: RequestInit) => {
  const request = new Request(new URL(url, site), init)
  return { request, url: new URL(request.url) }
}
const call = (url: string, action: string, input: unknown, headers: Record<string, string> = {}) =>
  eventOf(url, {
    method: 'POST',
    headers: { 'content-type': MEDIA_TYPE, ...headers },
    body: JSON.stringify({ action, input }),
  })

test("the graph at a page's own url, its Link, the site index, and no graph on other pages", async () => {
  const { affordancesHandle } = await app({ name: 'Shop' })
  const handle = affordancesHandle()
  const graph = await handle({
    event: eventOf('/cart', { headers: { accept: MEDIA_TYPE } }),
    resolve: html,
  })
  expect(graph.headers.get('content-type')).toBe(MEDIA_TYPE)
  const body = (await graph.json()) as { page: string; actions: { name: string }[] }
  expect(body.page).toBe('/cart')
  expect(body.actions.map(({ name }) => name)).toEqual(['addToCart'])
  expect(JSON.stringify(body)).not.toContain('"ui"')
  const page = await handle({ event: eventOf('/cart'), resolve: html })
  expect(page.headers.get('link')).toBe('<?affordances=1>; rel="affordances"')
  expect(page.headers.get('vary')).toBe('Accept')
  const index = await handle({ event: eventOf('/.well-known/affordances.json'), resolve: html })
  expect(((await index.json()) as { name: string }).name).toBe('Shop')
  const other = await handle({
    event: eventOf('/about', { headers: { accept: MEDIA_TYPE } }),
    resolve: html,
  })
  expect(other.headers.get('content-type')).toBe('text/html')
})

test("ui mode's own origin: paths.origin configured refuses a rebound page; AFFORDANCES_ORIGIN comes first; unset is the request's url", async () => {
  const ui = { 'x-affordances-via': 'ui', 'sec-fetch-site': 'same-origin' }
  {
    const { affordancesHandle } = await app({ pathsOrigin: 'https://shop.example/base' })
    const handle = affordancesHandle()
    const own = await handle({
      event: call('/cart', 'addToCart', { sku: 'T' }, { ...ui, origin: 'https://shop.example' }),
      resolve: html,
    })
    expect(own.headers.get('x-affordances-via')).toBe('ui')
    const rebound = await handle({
      event: call('/cart', 'addToCart', { sku: 'T' }, { ...ui, origin: 'http://evil.example' }),
      resolve: html,
    })
    expect(rebound.headers.get('x-affordances-via')).toBe('agent')
  }
  {
    vi.stubEnv('AFFORDANCES_ORIGIN', 'https://public.example')
    const { affordancesHandle } = await app({ pathsOrigin: 'https://shop.example' })
    const handle = affordancesHandle()
    const env = await handle({
      event: call('/cart', 'addToCart', { sku: 'T' }, { ...ui, origin: 'https://public.example' }),
      resolve: html,
    })
    expect(env.headers.get('x-affordances-via')).toBe('ui')
    vi.unstubAllEnvs()
  }
  {
    const { affordancesHandle } = await app()
    const handle = affordancesHandle()
    // without Sec-Fetch-Site, the Origin is compared with the request's url
    const own = await handle({
      event: call('/cart', 'addToCart', { sku: 'T' }, { 'x-affordances-via': 'ui', origin: site }),
      resolve: html,
    })
    expect(own.headers.get('x-affordances-via')).toBe('ui')
    const other = await handle({
      event: call(
        '/cart',
        'addToCart',
        { sku: 'T' },
        { 'x-affordances-via': 'ui', origin: 'http://evil.example' },
      ),
      resolve: html,
    })
    expect(other.headers.get('x-affordances-via')).toBe('agent')
  }
  {
    const { affordancesHandle } = await app({ pathsOrigin: 'https://shop.example' })
    // origin: false skips paths.origin: the request's url again
    const handle = affordancesHandle({ origin: false })
    const own = await handle({
      event: call('/cart', 'addToCart', { sku: 'T' }, { 'x-affordances-via': 'ui', origin: site }),
      resolve: html,
    })
    expect(own.headers.get('x-affordances-via')).toBe('ui')
  }
})

// a form post to a product page, as a browser sends one
const post = (body: Record<string, string>) => ({
  request: new Request(`${site}/products/tee`, { method: 'POST', body: new URLSearchParams(body) }),
})
test("formAction: the form's fields are the input, run as the person's own call; fail() for refusals; redirect() is kit's 303", async () => {
  const { formAction, addToCart, placeOrder, withEvent, cart } = await app()
  const added = await withEvent(post({ sku: 'TEE-M', quantity: '2' }), () =>
    formAction(addToCart)(post({ sku: 'TEE-M', quantity: '2' })),
  )
  expect(added).toEqual({ ok: true, output: { via: 'ui' }, message: 'Added 2 × TEE-M' })
  expect(cart.count).toBe(2)
  // invalid input: kit's fail(), with the issues, for the form to show
  const invalid = (await withEvent(post({ sku: 'TEE-M', quantity: '0' }), () =>
    formAction(addToCart)(post({ sku: 'TEE-M', quantity: '0' })),
  )) as { status: number; data: { error: string; code: string; issues: unknown[] } }
  expect(invalid.status).toBe(422)
  expect(invalid.data.code).toBe('invalid_input')
  expect(typeof invalid.data.error).toBe('string')
  expect(invalid.data.issues.length).toBeGreaterThan(0)
  // redirect() in run: kit's redirect, which a form follows with JavaScript on or off
  const thrown = await withEvent(post({}), () => formAction(placeOrder)(post({}))).catch(
    (error: unknown) => error,
  )
  expect(isRedirect(thrown)).toBe(true)
  expect(thrown).toMatchObject({ status: 303, location: '/account/orders' })
})

test('a route with a graph that prerenders stops the build, naming the page and the fix; one without a graph is fine', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'aff-kit-'))
  const write = (file: string, body = '') => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    writeFileSync(path.join(root, file), body)
  }
  write('src/routes/cart/+page.svelte')
  write('src/routes/cart/state.server.ts', 'export default {}')
  write('src/routes/pages/about/+page.ts', 'export const prerender = true')
  expect(() => checkPrerendered(root)).not.toThrow()
  write('src/routes/cart/+page.ts', 'export const prerender = true')
  expect(() => checkPrerendered(root)).toThrow(
    /src\/routes\/cart prerenders.*export const prerender = false/,
  )
  // a layout above it that prerenders counts too
  write('src/routes/cart/+page.ts', '')
  write('src/routes/+layout.ts', "export const prerender = 'auto'")
  expect(() => checkPrerendered(root)).toThrow(/src\/routes\/cart prerenders/)
})

test("the plugin: md's server copy through vite, the glob of the graph files, and kit's paths.origin", () => {
  const plugin = affordances({ name: 'Shop' })
  expect(plugin.config()).toEqual({ ssr: { noExternal: ['@affordances/sveltekit'] } })
  plugin.configResolved({
    root: '/app',
    define: { __SVELTEKIT_PATHS_ORIGIN__: '"https://shop.example"' },
  })
  const id = plugin.resolveId('virtual:affordances/sveltekit')!
  const code = plugin.load(id)!
  expect(code).toContain(
    'import.meta.glob("/src/routes/**/{state,actions}.server.{ts,js}", { eager: true })',
  )
  expect(JSON.parse(/export const build = (.*)/.exec(code)![1]!)).toEqual({
    name: 'Shop',
    pathsOrigin: 'https://shop.example',
  })
  plugin.configResolved({ root: '/app', define: { __SVELTEKIT_PATHS_ORIGIN__: 'undefined' } })
  expect(JSON.parse(/export const build = (.*)/.exec(plugin.load(id)!)![1]!)).toEqual({
    name: 'Shop',
  })
  expect(plugin.resolveId('other')).toBeUndefined()
})

test("cookies an action's run sets through kit's event are on the call's response, which is the handle's own", async () => {
  const { affordancesHandle, withEvent } = await app()
  const handle = affordancesHandle()
  const set: string[] = []
  const cookies = {
    set: (name: string) => void set.push(name),
    serialize: (name: string, value: string, options: { path: string }) =>
      `${name}=${value}; Path=${options.path}`,
  }
  const event = { ...call('/products/tee', 'startSession', {}), cookies }
  // kit's getRequestEvent() is the event the handle gets
  const response = await withEvent(event, () => handle({ event, resolve: html }))
  expect(response.status).toBe(200)
  expect(set).toEqual(['sid'])
  expect(response.headers.getSetCookie()).toEqual(['sid=new; Path=/'])
})

test("adapter-node's ORIGIN is a configured origin: a rebound page is refused and a proxy admitted; under an envPrefix, a url not from the Host is", async () => {
  const ui = { 'x-affordances-via': 'ui', 'sec-fetch-site': 'same-origin' }
  // adapter-node with ORIGIN builds every request's url from it, whatever Host the request names
  const at = (host: string, origin: string) => {
    const request = new Request('https://shop.example/cart', {
      method: 'POST',
      headers: { 'content-type': MEDIA_TYPE, host, origin, ...ui },
      body: JSON.stringify({ action: 'addToCart', input: { sku: 'T' } }),
    })
    return { request, url: new URL(request.url) }
  }
  for (const env of [{ ORIGIN: 'https://shop.example' }, {}]) {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value)
    const { affordancesHandle } = await app()
    const handle = affordancesHandle()
    const via = async (host: string, origin: string) =>
      (await handle({ event: at(host, origin), resolve: html })).headers.get('x-affordances-via')
    // a rebound page: the attacker's name for the Host and the Origin, the browser's same-origin
    expect(await via('evil.example', 'http://evil.example')).toBe('agent')
    // behind a proxy that sends its own Host, the site's page
    expect(await via('internal:3000', 'https://shop.example')).toBe('ui')
    // the site's page, asked on its own name
    expect(await via('shop.example', 'https://shop.example')).toBe('ui')
    vi.unstubAllEnvs()
  }
})
