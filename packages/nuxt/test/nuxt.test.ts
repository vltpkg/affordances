import { MEDIA_TYPE } from '@affordances/protocol'
import { createApp, toNodeListener } from 'h3'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { graphPages, moduleCode, type NuxtPage, patterns, withoutGraphFiles } from '../src/build.ts'
import { checkPrerendered, clientGuard } from '../src/index.ts'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

test("vue-router paths as core's patterns: params, optional params and catch-alls, as md/nuxt reads them", () => {
  expect(patterns('/products/:slug()')).toEqual(['/products/[slug]'])
  expect(patterns('/:lang?/about')).toEqual(['/[lang]/about', '/about'])
  expect(patterns('/docs/:slug(.*)*')).toEqual(['/docs/[[...slug]]'])
  expect(patterns('/')).toEqual(['/'])
})

const app = '/app/app/pages'
const tree: NuxtPage[] = [
  { path: '/', file: `${app}/index.vue` },
  { path: '/cart', file: `${app}/cart.vue` },
  { path: '/about', file: `${app}/about.vue` },
  { path: '/products/:slug()', file: `${app}/products/[slug].vue` },
  {
    path: '/account',
    file: `${app}/account.vue`,
    children: [{ path: 'orders', file: `${app}/account/orders.vue` }],
  },
]
const files = new Set([
  `${app}/index.state.server.ts`,
  `${app}/index.actions.server.ts`,
  `${app}/cart.state.server.ts`,
  `${app}/products/[slug].actions.server.ts`,
  `${app}/account/orders.state.server.ts`,
])

test("each page's graph files beside its .vue, children under their parents' paths; a page without them isn't a graph page", () => {
  expect(graphPages(tree, (file) => files.has(file))).toEqual([
    {
      path: '/',
      patterns: ['/'],
      state: `${app}/index.state.server.ts`,
      actions: `${app}/index.actions.server.ts`,
    },
    { path: '/cart', patterns: ['/cart'], state: `${app}/cart.state.server.ts` },
    {
      path: '/products/:slug()',
      patterns: ['/products/[slug]'],
      actions: `${app}/products/[slug].actions.server.ts`,
    },
    {
      path: '/account/orders',
      patterns: ['/account/orders'],
      state: `${app}/account/orders.state.server.ts`,
    },
  ])
})

test('the graph files nuxt scanned as pages are taken out of its routes, nested ones too', () => {
  const scanned: NuxtPage[] = [
    { path: '/cart', file: `${app}/cart.vue` },
    { path: '/cart.state.server', file: `${app}/cart.state.server.ts` },
    {
      path: '/account',
      file: `${app}/account.vue`,
      children: [
        { path: 'orders', file: `${app}/account/orders.vue` },
        { path: 'orders.state.server', file: `${app}/account/orders.state.server.ts` },
      ],
    },
  ]
  expect(
    withoutGraphFiles(scanned).map(function paths(page): unknown {
      return [page.path, ...(page.children ?? []).map(paths)]
    }),
  ).toEqual([['/cart'], ['/account', ['orders']]])
})

test("the module nitro bundles: each graph page's modules on its patterns, and the module's options", () => {
  const code = moduleCode(graphPages(tree, (file) => files.has(file)).slice(0, 2), { name: 'Shop' })
  expect(code).toContain(`import * as state0 from "${app}/index.state.server.ts"`)
  expect(code).toContain(`import * as actions0 from "${app}/index.actions.server.ts"`)
  expect(code).toContain(
    'export const pages = [{ patterns: ["/"], state: state0, actions: actions0 }, { patterns: ["/cart"], state: state1 }]',
  )
  expect(code).toContain('export const build = {"name":"Shop"}')
})

// the rollup context's error, which ends the build
const error = (message: string): never => {
  throw new Error(message)
}
test('a client module that imports a graph file fails the build, naming the importer; the server build is fine', () => {
  const guard = clientGuard()
  const client = { environment: { name: 'client' }, error }
  expect(() => guard.resolveId!.call(client, './cart.state.server', `${app}/cart.vue`, {})).toThrow(
    /cart\.vue imports \.\/cart\.state\.server.*server only/,
  )
  expect(() =>
    guard.resolveId!.call(client, '/x/cart.actions.server.ts?v=1', `${app}/cart.vue`, {}),
  ).toThrow(/graph file/)
  // the server's build (nitro's, or vite's ssr) imports them
  expect(
    guard.resolveId!.call(
      { environment: { name: 'ssr' }, error },
      './cart.state.server',
      `${app}/x.ts`,
      {},
    ),
  ).toBeUndefined()
  expect(
    guard.resolveId!.call({ error }, './cart.state.server', `${app}/x.ts`, { ssr: true }),
  ).toBeUndefined()
  expect(guard.resolveId!.call(client, './cart', `${app}/cart.vue`, {})).toBeUndefined()
})

test('a prerendered route with a graph stops the build, naming the route and the fix; one without is fine', () => {
  const pages = graphPages(tree, (file) => files.has(file))
  expect(() => checkPrerendered(['/about', '/pages/about'], pages)).not.toThrow()
  expect(() => checkPrerendered(['/about', '/products/tee'], pages)).toThrow(
    /\/products\/tee is prerendered.*\[slug\]\.actions\.server\.ts.*prerender: false/,
  )
})

// the middleware and plugin, on a real h3 app, with the module's virtual module filled in
const site = async (options: { origin?: string | string[] | false; siteUrl?: string } = {}) => {
  vi.resetModules()
  const nitro = await import('./nitro-modules.ts')
  const runtime = await import('../src/runtime.ts')
  const { defineAction, defineState } = runtime.createAffordances<{ id: string }>({
    auth: (request) => {
      const id = request.headers.get('cookie')?.match(/sid=([^;]+)/)?.[1]
      return id ? { id } : null
    },
  })
  const { setCookie } = await import('h3')
  const cart = { count: 0 }
  const state = defineState(
    ({ ctx }) => ({ cart: { count: cart.count, who: ctx.session?.id ?? null } }),
    {
      description: 'The cart',
    },
  )
  const addToCart = defineAction({
    name: 'addToCart',
    description: 'Add a product to the cart',
    input: z.object({ sku: z.string() }),
    expose: 'public',
    ui: true,
    run: (_, ctx) => {
      // as the example starts a session: a cookie on the request's h3 event
      if (!ctx.session) setCookie(runtime.context().event, 'sid', 'new', { path: '/' })
      cart.count += 1
      return { via: ctx.via }
    },
  })
  nitro.setNitro({
    pages: [
      { patterns: ['/cart'], state: { default: state }, actions: { addToCart, notAnAction: 1 } },
    ],
    build: { name: 'Shop', ...(options.origin !== undefined && { origin: options.origin }) },
    ...(options.siteUrl && { siteUrl: options.siteUrl }),
  })
  const middleware = (await import('../src/middleware.ts')).default
  const { withLink } = await import('../src/plugin.ts')
  const h3 = createApp()
  h3.use(middleware)
  // the page, as nuxt's renderer answers it, with render:response's headers
  h3.use(
    (await import('h3')).defineEventHandler((event) => {
      const rendered = {
        headers: { 'content-type': 'text/html;charset=utf-8' } as Record<string, string>,
      }
      withLink(rendered, event.path)
      for (const [name, value] of Object.entries(rendered.headers))
        event.node.res.setHeader(name, value)
      return '<html><body>page</body></html>'
    }),
  )
  const server = createServer(toNodeListener(h3)).listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  return { base, server, cart }
}
const call = (base: string, headers: Record<string, string> = {}) =>
  fetch(`${base}/cart`, {
    method: 'POST',
    headers: { 'content-type': MEDIA_TYPE, ...headers },
    body: JSON.stringify({ action: 'addToCart', input: { sku: 'T' } }),
  })

test("the graph at a page's own url, its Link on the page's html, the site index, and an agent's call with the cookie run sets", async () => {
  const { base, server } = await site()
  try {
    const graph = await fetch(`${base}/cart`, { headers: { accept: MEDIA_TYPE } })
    expect(graph.headers.get('content-type')).toBe(MEDIA_TYPE)
    expect(
      ((await graph.json()) as { actions: { name: string }[] }).actions.map(({ name }) => name),
    ).toEqual(['addToCart'])
    const page = await fetch(`${base}/cart`)
    expect(await page.text()).toContain('page')
    expect(page.headers.get('link')).toBe('<?affordances=1>; rel="affordances"')
    expect(page.headers.get('vary')).toBe('Accept')
    expect(
      ((await (await fetch(`${base}/.well-known/affordances.json`)).json()) as { name: string })
        .name,
    ).toBe('Shop')
    const agent = await call(base)
    expect(agent.headers.get('x-affordances-via')).toBe('agent')
    expect(agent.headers.getSetCookie()).toEqual(['sid=new; Path=/'])
    expect(await agent.json()).toMatchObject({
      ok: true,
      changed: { cart: { count: 1, who: null } },
    })
    // another page is the app's
    expect(
      await (await fetch(`${base}/other`, { headers: { accept: MEDIA_TYPE } })).text(),
    ).toContain('page')
  } finally {
    server.close()
  }
})

test('ui mode: the option, AFFORDANCES_ORIGIN, then runtimeConfig.public.siteUrl, each compared with Origin only; unset is the Host', async () => {
  const ui = { 'x-affordances-via': 'ui', 'sec-fetch-site': 'same-origin' }
  for (const setup of [
    { origin: 'https://shop.example' },
    { env: 'https://shop.example' },
    { siteUrl: 'https://shop.example/base/' },
  ]) {
    if (setup.env) vi.stubEnv('AFFORDANCES_ORIGIN', setup.env)
    const { base, server } = await site({
      ...(setup.origin && { origin: setup.origin }),
      ...(setup.siteUrl && { siteUrl: setup.siteUrl }),
    })
    try {
      // a rebound page (the attacker's name for Host and Origin) is refused; the site's own page, behind a proxy, is admitted
      expect(
        (
          await call(base, { ...ui, host: 'evil.example', origin: 'http://evil.example' })
        ).headers.get('x-affordances-via'),
      ).toBe('agent')
      expect(
        (
          await call(base, { ...ui, host: 'internal:3000', origin: 'https://shop.example' })
        ).headers.get('x-affordances-via'),
      ).toBe('ui')
    } finally {
      server.close()
      vi.unstubAllEnvs()
    }
  }
  // origin: false skips AFFORDANCES_ORIGIN and siteUrl: the Host-built url, as unset
  vi.stubEnv('AFFORDANCES_ORIGIN', 'https://shop.example')
  const { base, server } = await site({ origin: false, siteUrl: 'https://shop.example' })
  try {
    expect(
      (await call(base, { 'x-affordances-via': 'ui', origin: base })).headers.get(
        'x-affordances-via',
      ),
    ).toBe('ui')
    expect(
      (await call(base, { 'x-affordances-via': 'ui', origin: 'https://shop.example' })).headers.get(
        'x-affordances-via',
      ),
    ).toBe('agent')
  } finally {
    server.close()
  }
})

test("runtimeConfig.public.siteUrl is declared, so NUXT_PUBLIC_SITE_URL sets it; an app's own value is kept", async () => {
  const { declareSiteUrl } = await import('../src/index.ts')
  const empty: { public?: Record<string, unknown> } = {}
  declareSiteUrl(empty)
  expect(empty).toEqual({ public: { siteUrl: '' } })
  const own = { public: { siteUrl: 'https://shop.example', other: 1 } }
  declareSiteUrl(own)
  expect(own).toEqual({ public: { siteUrl: 'https://shop.example', other: 1 } })
})

test("usePageState fetches the page's own url with its query, without the hash, keyed by it; refreshPageState by the same key", async () => {
  const nuxt = await import('./nitro-modules.ts')
  const { refreshPageState, usePageState } = await import('../src/page-state.ts')
  Object.assign(nuxt.route, { path: '/search', fullPath: '/search?q=tee#results' })
  usePageState()
  Object.assign(nuxt.route, { path: '/search', fullPath: '/search?q=mug' })
  usePageState()
  expect(nuxt.fetches).toEqual([
    { url: '/search?q=tee', key: 'affordances:/search?q=tee', headers: { accept: MEDIA_TYPE } },
    { url: '/search?q=mug', key: 'affordances:/search?q=mug', headers: { accept: MEDIA_TYPE } },
  ])
  await refreshPageState('/search?q=tee#x')
  await refreshPageState()
  expect(nuxt.refreshed).toEqual(['affordances:/search?q=tee', undefined])
})

test("context() outside a request says so; under nitro's stand-in for AsyncLocalStorage it names node compatibility", async () => {
  vi.resetModules()
  const runtime = await import('../src/runtime.ts')
  expect(() => runtime.context()).toThrow(/only set while @affordances\/nuxt's middleware answers/)
  // what unenv's stand-in for node:async_hooks gives a cloudflare build without node compatibility
  vi.doMock('node:async_hooks', () => ({
    AsyncLocalStorage: class {
      __unenv__ = true
      getStore() {
        return undefined
      }
      run<T>(_: unknown, fn: () => T) {
        return fn()
      }
    },
  }))
  vi.resetModules()
  const standIn = await import('../src/runtime.ts')
  expect(() => standIn.context()).toThrow(/nodeCompat: true.*nodejs_compat.*2026-08-04/)
  vi.doUnmock('node:async_hooks')
})

test('a path that starts with // (//, //?a, ///, //host/x) is a path to the middleware and plugin, never a 500', async () => {
  const { base, server } = await site()
  try {
    for (const path of ['//', '//?a', '///', '//evil.example/cart'])
      for (const method of ['GET', 'POST']) {
        const response = await fetch(`${base}${path}`, {
          method,
          headers: { accept: MEDIA_TYPE, 'content-type': MEDIA_TYPE },
          ...(method === 'POST' && { body: '{}' }),
        })
        expect([path, method, response.status]).not.toEqual([path, method, 500])
        expect(response.headers.get('link') ?? '').not.toContain('evil.example')
      }
  } finally {
    server.close()
  }
})
