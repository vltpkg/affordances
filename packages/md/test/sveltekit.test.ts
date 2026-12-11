import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, expect, test, vi } from 'vitest'
import { appRoutes, nextRoutes } from '../src/sveltekit/routes.ts'
import { md } from '../src/sveltekit/vite.ts'

afterEach(() => {
  vi.restoreAllMocks()
  vi.resetModules()
})

const page = (title: string, body: string) =>
  `<html><head><title>${title}</title></head><body><main>${body}</main></body></html>`

test("kit's route ids as md reads them: groups, matchers, optional and rest params", () => {
  expect(nextRoutes('/(shop)/products/[slug]')).toEqual(['/products/[slug]'])
  expect(nextRoutes('/orders/[id=integer]')).toEqual(['/orders/[id]'])
  expect(nextRoutes('/[[lang]]/about')).toEqual(['/[lang]/about', '/about'])
  expect(nextRoutes('/docs/[...rest]')).toEqual(['/docs/[[...rest]]'])
  expect(nextRoutes('/post-[id]')).toEqual(['/[id]'])
  expect(nextRoutes('/(app)')).toEqual(['/'])
  expect(
    appRoutes([
      { id: '/', page: true, endpoint: false },
      { id: '/cart', page: true, endpoint: true },
      { id: '/llms.txt', page: false, endpoint: true },
      { id: '/(shop)/products/[slug]', page: true, endpoint: false },
    ]),
  ).toEqual({ pages: ['/', '/cart', '/products/[slug]'], handlers: ['/llms.txt'] })
})

test("md()'s plugin: static/'s files and md's options, for the server's copy that goes through vite", () => {
  const root = mkdtempSync(path.join(tmpdir(), 'md-kit-'))
  mkdirSync(path.join(root, 'static'))
  writeFileSync(path.join(root, 'static', 'favicon.png'), '')
  const plugin = md({ exclude: ['/admin/:path*'] })
  expect(plugin.config()).toEqual({ ssr: { noExternal: ['@affordances/md'] } })
  plugin.configResolved({ root })
  const id = plugin.resolveId('virtual:affordances-md/sveltekit')!
  expect(JSON.parse(/export const build = (.*)/.exec(plugin.load(id)!)![1]!)).toEqual({
    public: ['/favicon.png'],
    literal: [],
    aliases: [],
    exclude: ['/admin/:path*'],
    link: true,
  })
  expect(plugin.resolveId('other')).toBeUndefined()
  expect(() => md({ exclude: ['/admin/:path('] })).toThrow(/./)
})

// md's handle over a kit app: on-demand pages, a gated one, an excluded one, a prerendered one; event.fetch is kit's
// in-process render, which records what it was asked
const site = 'https://shop.test'
// dev, unless a test says otherwise: there a request's url is vite's own, which md links on
const kit = async ({
  building = false,
  dev = true,
  pathsOrigin,
}: { building?: boolean; dev?: boolean; pathsOrigin?: string } = {}) => {
  vi.resetModules()
  const { setKit } = await import('./sveltekit-modules.ts')
  setKit({
    build: { exclude: ['/admin'], ...(pathsOrigin && { pathsOrigin }) },
    routes: [
      { id: '/', page: true, endpoint: false },
      { id: '/cart', page: true, endpoint: false },
      { id: '/secret', page: true, endpoint: false },
      { id: '/admin', page: true, endpoint: false },
      { id: '/pages/about', page: true, endpoint: false },
      { id: '/llms.txt', page: false, endpoint: true },
    ],
    // as kit lists them: no leading slash, with the page's data and its twin
    prerendered: [
      { path: 'pages/about' },
      { path: 'pages/about/__data.json' },
      { path: 'pages/about.md' },
    ],
    building,
    dev,
  })
  const fetched: { url: string; headers: Headers }[] = []
  // kit's event.fetch takes a path, resolved on the page's own origin, as well as a url
  const fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(typeof input === 'string' ? new URL(input, site) : input, init)
    const { pathname } = new URL(request.url)
    fetched.push({ url: pathname, headers: request.headers })
    if (pathname === '/secret' && !request.headers.get('cookie'))
      return new Response(null, { status: 303, headers: { location: '/login' } })
    return new Response(page(pathname, `<h1>Page ${pathname}</h1><a href="/cart">Cart</a>`), {
      headers: { 'content-type': 'text/html' },
    })
  }) as typeof globalThis.fetch
  const sveltekit = await import('../src/sveltekit/index.ts')
  const event = (url: string, init?: RequestInit) => {
    const request = new Request(`${site}${url}`, init)
    return { request, url: new URL(request.url), fetch }
  }
  return { ...sveltekit, event, fetched }
}
const resolveHtml = vi.fn(
  async (
    _: unknown,
    options?: {
      transformPageChunk?: (input: { html: string; done: boolean }) => string | undefined
    },
  ) => {
    const html = page('page', '<h1>page</h1>')
    return new Response(options?.transformPageChunk?.({ html, done: true }) ?? html, {
      headers: { 'content-type': 'text/html' },
    })
  },
)

test('a twin renders its page through event.fetch, in process; a gate in the sequence holds for it', async () => {
  const { mdHandle, event, fetched } = await kit()
  const handle = mdHandle()
  for (const init of [{}, { headers: { accept: 'text/markdown' } }]) {
    const twin = await handle({
      event: event(Object.keys(init).length ? '/cart' : '/cart.md', init),
      resolve: resolveHtml,
    })
    expect(twin.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
    const text = await twin.text()
    expect(text).toContain('# Page /cart')
    expect(text).toContain('[Cart](https://shop.test/cart.md)')
  }
  expect(fetched.map(({ url }) => url)).toEqual(['/cart', '/cart'])
  expect(fetched[0]!.headers.get('accept')).toBe('text/html')
  expect(fetched[0]!.headers.get('x-affordances-md-render')).toBe('1')
  const gated = await handle({ event: event('/secret.md'), resolve: resolveHtml })
  expect(gated.status).toBe(303)
  expect(gated.headers.get('location')).toBe('/login')
  expect(resolveHtml).not.toHaveBeenCalled()
})

test('kit never self-fetches over the network for md: a url with no page, or a built prerendered page, is a 404 here', async () => {
  const { mdHandle, event, fetched } = await kit()
  const handle = mdHandle()
  const missing = await handle({ event: event('/nope.md'), resolve: resolveHtml })
  expect(missing.status).toBe(404)
  const built = await handle({ event: event('/pages/about.md'), resolve: resolveHtml })
  expect(built.status).toBe(404)
  expect(fetched).toEqual([])
})

test("while the build prerenders, a prerendered page's twin renders, for the file kit writes", async () => {
  const { mdHandle, event, fetched } = await kit({ building: true })
  const twin = await mdHandle()({ event: event('/pages/about.md'), resolve: resolveHtml })
  expect(await twin.text()).toContain('# Page /pages/about')
  expect(fetched.map(({ url }) => url)).toEqual(['/pages/about'])
})

test("a page's html gets its Link, Vary and a <link> in its head; excluded pages, kit's own urls and renders pass by", async () => {
  const { mdHandle, event } = await kit()
  const handle = mdHandle()
  const cart = await handle({ event: event('/cart'), resolve: resolveHtml })
  expect(cart.headers.get('link')).toBe('</cart.md>; rel="alternate"; type="text/markdown"')
  expect(cart.headers.get('vary')).toBe('Accept')
  expect(await cart.text()).toContain(
    '<link rel="alternate" type="text/markdown" href="/cart.md"></head>',
  )
  const admin = await handle({ event: event('/admin'), resolve: resolveHtml })
  expect(admin.headers.get('link')).toBeNull()
  expect(await admin.text()).not.toContain('text/markdown')
  for (const [url, headers] of [
    ['/admin.md', {}],
    ['/admin', { accept: 'text/markdown' }],
    ['/_app/remote/abc/add', { accept: 'text/markdown' }],
    ['/cart', { accept: 'text/markdown', 'x-affordances-md-render': '1' }],
  ] as const) {
    const response = await handle({ event: event(url, { headers }), resolve: resolveHtml })
    expect({ url, type: response.headers.get('content-type') }).toEqual({ url, type: 'text/html' })
  }
})

test('llms.txt renders each twin in process: md answers the twin url, event.fetch only the page', async () => {
  const { createLlmsTxtHandler, event, fetched } = await kit()
  const response = await createLlmsTxtHandler()(event('/llms.txt'))
  const text = await response.text()
  expect(text).toContain('[/cart](https://shop.test/cart.md)')
  expect(text).not.toContain('/admin')
  // pages, never twin urls: kit would answer those over the network
  expect(fetched.every(({ url }) => !url.endsWith('.md'))).toBe(true)
  expect(fetched.map(({ url }) => url)).toContain('/cart')
})

// kit's prerender.origin when the app sets none
const atKit = (url: string) => {
  const request = new Request(`http://sveltekit-prerender${url}`)
  return { request, url: new URL(request.url) }
}
test("while kit prerenders at its own placeholder origin, md's files link relative to the site, never sveltekit-prerender", async () => {
  const { mdHandle, createLlmsTxtHandler, fetched } = await kit({ building: true })
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { event } = await kit({ building: true })
  const asKit = (url: string) => ({ ...atKit(url), fetch: event(url).fetch })
  const twin = await mdHandle()({ event: asKit('/pages/about.md'), resolve: resolveHtml })
  const text = await twin.text()
  expect(text).toContain('url: "/pages/about"')
  expect(text).toContain('[Cart](/cart.md)')
  expect(twin.headers.get('link')).toBe('</pages/about>; rel="canonical"')
  expect(text).not.toMatch(
    /localhost|127\.0\.0\.1|sveltekit-prerender|no-origin\.invalid|https?:\/\//,
  )
  const txt = await (await createLlmsTxtHandler()(asKit('/llms.txt'))).text()
  expect(txt).toContain('[/cart](/cart.md)')
  expect(txt).not.toMatch(/sveltekit-prerender|no-origin\.invalid/)
  // event.fetch is only ever given a path, on kit's own origin
  expect(fetched.every(({ url }) => url.startsWith('/'))).toBe(true)
  // the build says so, once, and names the setting
  const origin = warn.mock.calls
    .map(([message]) => String(message))
    .filter((m) => m.includes('paths.origin'))
  expect(origin).toHaveLength(1)
  // kit 3 reads its options from sveltekit() in vite.config; it has no svelte.config
  expect(origin[0]).toContain("vite.config's sveltekit()")
  expect(origin[0]).not.toContain('svelte.config')
})

// a production server's request, sent with a Host of an attacker's: adapter-node without ORIGIN builds the url from it
const poisoned = (at: string) => {
  const request = new Request(`http://evil.example${at}`, { headers: { host: 'evil.example' } })
  return { request, url: new URL(request.url) }
}
test("on demand in production, md's links name a configured origin, or ORIGIN's url, and never a poisoned Host", async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  // nothing configured: links relative to the site, and the server says to set one
  {
    const { mdHandle, createLlmsTxtHandler, event } = await kit({ dev: false })
    const at = (where: string) => ({ ...poisoned(where), fetch: event(where).fetch })
    const twin = await mdHandle()({ event: at('/cart.md'), resolve: resolveHtml })
    const text = await twin.text()
    expect(text).toContain('url: "/cart"')
    expect(text).not.toContain('evil.example')
    expect(twin.headers.get('link') ?? '').not.toContain('evil.example')
    const txt = await (await createLlmsTxtHandler()(at('/llms.txt'))).text()
    expect(txt).toContain('[/cart](/cart.md)')
    expect(txt).not.toContain('evil.example')
    expect(warn.mock.calls.some(([m]) => String(m).includes('set ORIGIN (adapter-node)'))).toBe(
      true,
    )
  }
  // AFFORDANCES_ORIGIN, then paths.origin, name the site
  for (const [env, pathsOrigin, own] of [
    ['https://public.example', 'https://shop.example', 'https://public.example'],
    [undefined, 'https://shop.example/base', 'https://shop.example'],
  ] as const) {
    if (env) vi.stubEnv('AFFORDANCES_ORIGIN', env)
    const { mdHandle, event } = await kit({ dev: false, pathsOrigin })
    const twin = await mdHandle()({
      event: { ...poisoned('/cart.md'), fetch: event('/cart.md').fetch },
      resolve: resolveHtml,
    })
    const text = await twin.text()
    expect(text).toContain(`url: "${own}/cart"`)
    expect(text).not.toContain('evil.example')
    vi.unstubAllEnvs()
  }
  // adapter-node's ORIGIN: the request's url is the site's, not the Host's
  {
    vi.stubEnv('ORIGIN', 'https://shop.test')
    const { mdHandle, event } = await kit({ dev: false })
    const twin = await mdHandle()({ event: event('/cart.md'), resolve: resolveHtml })
    expect(await twin.text()).toContain('url: "https://shop.test/cart"')
    vi.unstubAllEnvs()
  }
})

test('a markdown request at //, /// or //?a is answered, never a thrown 500', async () => {
  vi.stubEnv('ORIGIN', 'https://shop.test')
  const { mdHandle, event } = await kit({ dev: false })
  for (const at of ['//', '///', '//?a=1']) {
    const answer = await mdHandle()({
      event: event(at, { headers: { accept: 'text/markdown' } }),
      resolve: resolveHtml,
    })
    expect([at, answer.status < 500]).toEqual([at, true])
  }
  vi.unstubAllEnvs()
})
