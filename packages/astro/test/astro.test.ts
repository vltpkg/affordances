import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { MEDIA_TYPE } from '@affordances/protocol'
import { afterEach, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { type AstroRoute, CodegenError, generate, nextRoute, scan } from '../src/build.ts'
import { affordances } from '../src/integration.ts'
import { originOf } from '../src/origin.ts'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  vi.resetModules()
})

// a project: pages, the files beside them, and astro's routes for them
const project = (files: Record<string, string>) => {
  const root = mkdtempSync(path.join(tmpdir(), 'aff-astro-'))
  for (const [file, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    writeFileSync(path.join(root, file), body)
  }
  return root
}
const page = (pattern: string, entrypoint: string, isPrerendered = false): AstroRoute => ({
  pattern,
  entrypoint,
  type: 'page',
  origin: 'project',
  isPrerendered,
})

test("a page's graph is the _<page>.state.ts and _<page>.actions.ts beside it, so two pages in one directory never share one", () => {
  const root = project({
    'src/pages/cart.astro': '',
    'src/pages/_cart.state.ts': 'export default {}',
    'src/pages/_cart.actions.ts':
      "export const updateQuantity = defineAction({ name: 'updateQuantity' })\nexport const removeItem = defineAction({ name: 'removeItem' })",
    'src/pages/checkout.astro': '',
    'src/pages/products/[slug].astro': '',
    'src/pages/products/_[slug].actions.ts':
      "export const addToCart = defineAction({ name: 'addToCart' })",
    'src/pages/docs/[...path].astro': '',
    'src/pages/docs/_[...path].state.ts': 'export default {}',
  })
  const routes = [
    page('/cart', 'src/pages/cart.astro'),
    page('/checkout', 'src/pages/checkout.astro'),
    page('/products/[slug]', 'src/pages/products/[slug].astro'),
    page('/docs/[...path]', 'src/pages/docs/[...path].astro'),
    // astro's own routes and an integration's are never the app's pages
    { ...page('/_actions/[...path]', 'node_modules/astro/actions.js'), origin: 'internal' },
    { ...page('/api/cart', 'src/pages/api/cart.ts'), type: 'endpoint' },
  ]
  expect(scan(root, routes)).toEqual([
    {
      route: '/cart',
      state: 'src/pages/_cart.state',
      actions: {
        file: 'src/pages/_cart.actions',
        exports: [
          { local: 'updateQuantity', name: 'updateQuantity' },
          { local: 'removeItem', name: 'removeItem' },
        ],
      },
    },
    { route: '/docs/[[...path]]', state: 'src/pages/docs/_[...path].state' },
    {
      route: '/products/[slug]',
      actions: {
        file: 'src/pages/products/_[slug].actions',
        exports: [{ local: 'addToCart', name: 'addToCart' }],
      },
    },
  ])
  expect(nextRoute('/docs/[...path]')).toEqual('/docs/[[...path]]')
  // the manifest module, written once and again only when it changes
  const out = generate(root, routes, { name: 'Shop' })
  expect(readFileSync(out, 'utf8')).toContain("from '../src/pages/_cart.actions'")
  expect(readFileSync(out, 'utf8')).toContain('@affordances/astro')
})

test('a prerendered page with a graph stops the build, naming the page and the fix', () => {
  const root = project({
    'src/pages/index.astro': '',
    'src/pages/_index.state.ts': 'export default {}',
  })
  expect(() => scan(root, [page('/', 'src/pages/index.astro', true)])).toThrow(CodegenError)
  expect(() => scan(root, [page('/', 'src/pages/index.astro', true)])).toThrow(
    /src\/pages\/index\.astro prerenders.*src\/pages\/_index\.state\.ts.*export const prerender = false/,
  )
  // one without a graph is fine prerendered
  expect(scan(root, [page('/about', 'src/pages/about.astro', true)])).toEqual([])
})

test("the site's own origin: the option, then AFFORDANCES_ORIGIN, then site's origin without its base path; false is none", () => {
  expect(originOf('https://a.example', 'https://site.example', 'https://env.example')).toBe(
    'https://a.example',
  )
  expect(originOf(undefined, 'https://site.example', 'https://env.example')).toBe(
    'https://env.example',
  )
  expect(originOf(undefined, 'https://site.example/docs/', undefined)).toBe('https://site.example')
  expect(originOf(undefined, 'http://localhost:3003', undefined)).toBe('http://localhost:3003')
  expect(originOf(false, 'https://site.example', 'https://env.example')).toBeUndefined()
  expect(originOf(undefined, undefined, undefined)).toBeUndefined()
})

test('the integration adds its middleware, md bundles it, and gives it the manifest and options', () => {
  const root = project({
    'src/pages/cart.astro': '',
    'src/pages/_cart.state.ts': 'export default {}',
  })
  const added: unknown[] = []
  const injected: unknown[] = []
  let vite:
    | {
        ssr: unknown
        plugins: { resolveId: (id: string) => unknown; load: (id: string) => unknown }[]
      }
    | undefined
  const integration = affordances({ name: 'Shop', origin: false })
  integration.hooks['astro:config:setup']({
    config: { root: new URL(`file://${root}/`), site: 'https://shop.example/base' },
    addMiddleware: (middleware) => added.push(middleware),
    injectRoute: (route) => injected.push(route),
    updateConfig: ({ vite: given }) => {
      vite = given as typeof vite
    },
  })
  integration.hooks['astro:routes:resolved']({ routes: [page('/cart', 'src/pages/cart.astro')] })
  expect(added).toEqual([{ entrypoint: '@affordances/astro/middleware', order: 'pre' }])
  // the site index's url is the app's, on demand, so it reaches the middleware
  expect(injected).toEqual([
    {
      pattern: '/.well-known/affordances.json',
      entrypoint: '@affordances/astro/well-known',
      prerender: false,
    },
  ])
  expect(vite!.ssr).toEqual({ noExternal: ['@affordances/astro'] })
  const [plugin] = vite!.plugins
  const id = plugin!.resolveId('virtual:affordances/astro') as string
  const code = plugin!.load(id) as string
  expect(code).toContain(path.join(root, '.affordances', 'manifest.ts'))
  expect(JSON.parse(/export const options = (.*)/.exec(code)![1]!)).toEqual({
    origin: false,
    site: 'https://shop.example/base',
  })
  expect(plugin!.resolveId('other')).toBeUndefined()
})

// the middleware over a small app: a cart page with a graph, one action a page calls (ui: true), one it doesn't
type Session = { id: string }
type Astro = typeof import('../src/index.ts')
const shop = ({ createAffordances, context }: Astro) => {
  const { defineAction, defineState } = createAffordances<Session>({
    auth: (request) => {
      const id = request.headers.get('cookie')?.match(/sid=([^;]+)/)?.[1]
      return id ? { id } : null
    },
  })
  const cart = { count: 0 }
  const seen: { locals?: unknown; via?: string }[] = []
  const addToCart = defineAction({
    name: 'addToCart',
    description: 'Add a product to the cart',
    input: z.object({ slug: z.string() }),
    expose: 'public',
    ui: true,
    run: (_, ctx) => {
      seen.push({ locals: context().locals, via: ctx.via })
      cart.count += 1
      return { changed: { cart: { count: cart.count } } }
    },
  })
  const clearCart = defineAction({
    name: 'clearCart',
    description: 'Empty the cart',
    input: z.object({}),
    run: () => {
      cart.count = 0
    },
  })
  const state = defineState(() => ({ cart: { count: cart.count } }), { description: 'The cart' })
  return {
    manifest: { name: 'Shop', routes: { '/cart': { state, actions: [addToCart, clearCart] } } },
    addToCart,
    seen,
  }
}

const site = 'http://localhost:3003'
// astro's context for a request: as much of it as the middleware and an action read
const contextOf = (url: string, init?: RequestInit) => {
  const request = new Request(new URL(url, site), init)
  return { request, url: new URL(request.url), locals: { from: 'astro' } } as never
}
const html = async () =>
  new Response('<html><head></head><body>Cart</body></html>', {
    headers: { 'content-type': 'text/html' },
  })
// a fresh app and middleware, with the module the test fills in, all from one module graph: one context store, as in
// a server bundle
const app = async (options = {}) => {
  vi.resetModules()
  const { setBuild } = await import('./astro-build.ts')
  const astro = await import('../src/index.ts')
  const built = shop(astro)
  setBuild({ manifest: built.manifest as never, options })
  const { onRequest } = await import('../src/middleware.ts')
  const { within } = await import('../src/context.ts')
  return { ...built, ...astro, onRequest, within }
}
const call = (action: string, headers: Record<string, string> = {}) =>
  contextOf('/cart', {
    method: 'POST',
    headers: { 'content-type': MEDIA_TYPE, cookie: 'sid=s1', ...headers },
    body: JSON.stringify({ action, input: action === 'addToCart' ? { slug: 'tee' } : {} }),
  })

test("a graph page's graph at its own url, its Link on the html, the site index, and no graph on other pages", async () => {
  const { onRequest } = await app({ site })
  const graph = await onRequest(contextOf('/cart', { headers: { accept: MEDIA_TYPE } }), html)
  expect(graph.headers.get('content-type')).toBe(MEDIA_TYPE)
  const body = (await graph.json()) as { page: string; actions: { name: string }[] }
  expect(body.page).toBe('/cart')
  // only exposed actions, and never whether one is a page's (ui: true)
  expect(body.actions.map(({ name }) => name)).toEqual(['addToCart'])
  expect(JSON.stringify(body)).not.toContain('"ui"')
  const query = await onRequest(contextOf('/cart?affordances=1'), html)
  expect(query.headers.get('content-type')).toBe(MEDIA_TYPE)
  const rendered = await onRequest(contextOf('/cart'), html)
  expect(rendered.headers.get('link')).toBe('<?affordances=1>; rel="affordances"')
  expect(rendered.headers.get('vary')).toBe('Accept')
  const index = await onRequest(contextOf('/.well-known/affordances.json'), html)
  expect(((await index.json()) as { name: string }).name).toBe('Shop')
  // a page without a graph is the page, untouched
  const other = await onRequest(contextOf('/about', { headers: { accept: MEDIA_TYPE } }), html)
  expect(other.headers.get('content-type')).toBe('text/html')
  expect(other.headers.get('link')).toBeNull()
})

test("an agent's call and a page's own: ui mode only for a declared action from the site's own origin, and context() in run", async () => {
  const { onRequest, seen } = await app({ site })
  const agent = await onRequest(call('addToCart', { origin: site }), html)
  expect([agent.status, agent.headers.get('x-affordances-via')]).toEqual([200, 'agent'])
  expect(await agent.json()).toMatchObject({ ok: true, changed: { cart: { count: 1 } } })
  const ui = { 'x-affordances-via': 'ui', 'sec-fetch-site': 'same-origin', origin: site }
  const own = await onRequest(call('addToCart', ui), html)
  expect([own.status, own.headers.get('x-affordances-via')]).toEqual([200, 'ui'])
  // run reads astro's context, the request's own
  expect(seen).toEqual([
    { locals: { from: 'astro' }, via: 'agent' },
    { locals: { from: 'astro' }, via: 'ui' },
  ])
  // site configured: a page on another origin, or a rebound one, gets agent rules
  for (const origin of ['https://evil.example', 'http://localhost:4102']) {
    const foreign = await onRequest(call('addToCart', { ...ui, origin }), html)
    expect(foreign.headers.get('x-affordances-via')).toBe('agent')
    expect(foreign.headers.get('access-control-allow-origin')).toBeNull()
  }
  // an action no page declared gets agent rules, which don't reach an unexposed one
  const undeclared = await onRequest(call('clearCart', ui), html)
  expect([undeclared.status, undeclared.headers.get('x-affordances-via')]).toEqual([404, 'agent'])
})

test("without an origin, ui mode compares the request's own url; origin: false ignores site", async () => {
  const { onRequest } = await app({ site, origin: false })
  // without Sec-Fetch-Site, the Origin is compared with the request's url: localhost:3003 here
  const ui = { 'x-affordances-via': 'ui' }
  const own = await onRequest(call('addToCart', { ...ui, origin: site }), html)
  expect(own.headers.get('x-affordances-via')).toBe('ui')
  const other = await onRequest(call('addToCart', { ...ui, origin: 'https://shop.example' }), html)
  expect(other.headers.get('x-affordances-via')).toBe('agent')
})

test('AFFORDANCES_ORIGIN, read as the server runs, comes before site', async () => {
  vi.stubEnv('AFFORDANCES_ORIGIN', 'https://shop.example')
  const { onRequest } = await app({ site })
  const ui = { 'x-affordances-via': 'ui', 'sec-fetch-site': 'same-origin' }
  const fromPublic = await onRequest(
    call('addToCart', { ...ui, origin: 'https://shop.example' }),
    html,
  )
  expect(fromPublic.headers.get('x-affordances-via')).toBe('ui')
  const local = await onRequest(call('addToCart', { ...ui, origin: site }), html)
  expect(local.headers.get('x-affordances-via')).toBe('agent')
})

test('an action called from page code runs as the ui path does, with the request from astro, and context() outside one throws', async () => {
  const { addToCart, seen, within, context } = await app()
  await within(contextOf('/cart', { headers: { cookie: 'sid=s2' } }), () =>
    addToCart({ slug: 'tee' }),
  )
  expect(seen).toEqual([{ locals: { from: 'astro' }, via: 'ui' }])
  expect(() => context()).toThrow(/only there while a request runs/)
})

// astro without security.allowedDomains: the request's url is localhost and its port, whatever the Host
const sent = (host: string, origin: string, extra: Record<string, string> = {}) =>
  ({
    request: new Request('http://localhost:4411/cart', {
      method: 'POST',
      headers: {
        host,
        origin,
        'content-type': MEDIA_TYPE,
        'x-affordances-via': 'ui',
        ...extra,
      },
      body: JSON.stringify({ action: 'addToCart', input: { slug: 'tee' } }),
    }),
    url: new URL('http://localhost:4411/cart'),
    locals: {},
  }) as never
test("with no origin configured, ui mode compares a page's Origin with the Host astro didn't trust; a configured one refuses a rebound name", async () => {
  const unset = (await app({ origin: false })).onRequest
  const viaOf = async (context: never) =>
    (await unset(context, html)).headers.get('x-affordances-via')
  // the Host it was sent to, as the browser's Origin names it
  expect(await viaOf(sent('127.0.0.2:4411', 'http://127.0.0.2:4411'))).toBe('ui')
  // not astro's localhost, which names no site
  expect(await viaOf(sent('127.0.0.2:4411', 'http://localhost:4411'))).toBe('agent')
  // configured: a rebound page (Host and Origin both a name of the attacker's) gets agent rules
  const { onRequest } = await app({ site })
  const rebound = await onRequest(
    sent('evil.example', 'http://evil.example', { 'sec-fetch-site': 'same-origin' }),
    html,
  )
  expect(rebound.headers.get('x-affordances-via')).toBe('agent')
})
