import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { appHandlers, appPages, nextRoutes } from '../src/nuxt/build.ts'
import md from '../src/nuxt/index.ts'
import {
  createLlmsFullHandler,
  createLlmsTxtHandler,
  type H3Event,
  mdMiddleware,
  useLocalFetch,
  withTwin,
} from '../src/nuxt/server.ts'
import { runtimeConfig, setBuild } from './nuxt-build.ts'

const page = (title: string, body: string) =>
  `<html><head><title>${title}</title></head><body><main>${body}</main></body></html>`

test("nuxt's pages as md reads them: params, catch-alls, optional params, children", () => {
  expect(nextRoutes('/products/:slug()')).toEqual(['/products/[slug]'])
  expect(nextRoutes('/:slug(.*)*')).toEqual(['/[[...slug]]'])
  expect(nextRoutes('/:lang?/about')).toEqual(['/[lang]/about', '/about'])
  expect(nextRoutes('/post-:id()')).toEqual(['/[id]'])
  expect(
    appPages([
      { path: '/' },
      { path: '/account', children: [{ path: '' }, { path: 'orders' }] },
      { path: '/products/:slug()' },
    ]),
  ).toEqual(['/', '/account', '/account/orders', '/products/[slug]'])
  expect(
    appHandlers([
      { route: '/api/cart', middleware: false },
      { route: '/api/products/:slug' },
      { route: '/llms.txt' },
      { route: '/og/**' },
      { route: '/__nuxt_error' },
      { route: '/_nuxt/**' },
      { middleware: true },
    ]),
  ).toEqual(['/api/cart', '/api/products/[slug]', '/llms.txt', '/og/[[..._]]'])
})

// the module over a nuxt that records what it's given
const nuxt = (
  routeRules: Record<string, { prerender?: boolean; headers?: Record<string, string> }> = {},
) => {
  const root = mkdtempSync(path.join(tmpdir(), 'md-nuxt-'))
  mkdirSync(path.join(root, 'public'))
  writeFileSync(path.join(root, 'public', 'favicon.ico'), '')
  const hooks = new Map<string, (...args: never[]) => void>()
  const given = {
    options: {
      rootDir: root,
      dir: { public: path.join(root, 'public') },
      serverHandlers: [] as { handler: string; middleware?: boolean }[],
      routeRules,
      nitro: {},
      runtimeConfig: {} as { public?: Record<string, unknown> },
    },
    hook: (name: string, run: (...args: never[]) => void) => hooks.set(name, run),
  }
  const call = (name: string, ...args: unknown[]) => hooks.get(name)!(...(args as never[]))
  return { given, call }
}

test("md's module: its middleware after the app's, md bundled, the build module, and a prerendered page's Link", () => {
  const { given, call } = nuxt({
    '/about': { prerender: true },
    '/admin': { prerender: true },
    '/blog/**': { prerender: true },
  })
  md({ exclude: ['/admin'] }, given as never)
  // runtimeConfig.public.siteUrl declared, so NUXT_PUBLIC_SITE_URL sets it as the server runs
  expect(given.options.runtimeConfig).toEqual({ public: { siteUrl: '' } })
  expect(given.options.serverHandlers).toEqual([
    { middleware: true, handler: expect.stringMatching(/\/nuxt-middleware\.js$/) },
  ])
  // its own rule only: an excluded page has no twin, and a pattern can't name its pages' twins
  expect(given.options.routeRules['/about']!.headers).toEqual({
    link: '</about.md>; rel="alternate"; type="text/markdown"',
  })
  expect(given.options.routeRules['/admin']!.headers).toBeUndefined()
  expect(given.options.routeRules['/blog/**']!.headers).toBeUndefined()
  call('pages:resolved', [{ path: '/' }, { path: '/about' }, { path: '/admin' }, { path: '/cart' }])
  const config: Record<string, never> = { externals: { inline: ['other'] } as never }
  call('nitro:config', config)
  const nitro = {
    options: { handlers: [{ route: '/llms.txt' }] },
    scannedHandlers: [{ route: '/api/cart' }, { route: '/__nuxt_error' }],
    hooks: { hook: (_: string, run: (routes: Set<string>) => void) => run(prerendered) },
  }
  const prerendered = new Set(['/', '/about', '/admin', '/about/_payload.json'])
  call('nitro:init', nitro)
  // each prerendered page's twin, and no other
  expect([...prerendered]).toEqual([
    '/',
    '/about',
    '/admin',
    '/about/_payload.json',
    '/index.md',
    '/about.md',
  ])
  const { externals, plugins, virtual } = config as unknown as {
    externals: { inline: string[] }
    plugins: string[]
    virtual: Record<string, () => string>
  }
  expect(externals.inline).toEqual(['other', '@affordances/md'])
  expect(plugins).toEqual([expect.stringMatching(/\/nuxt-plugin\.js$/)])
  expect(
    JSON.parse(/export const build = (.*)/.exec(virtual['#affordances-md/nuxt']!())![1]!),
  ).toEqual({
    pages: ['/', '/about', '/admin', '/cart'],
    handlers: ['/api/cart', '/llms.txt'],
    public: ['/favicon.ico'],
    literal: [],
    aliases: [],
    exclude: ['/admin'],
    link: true,
  })
  expect(() => md({ exclude: ['/admin/:path('] }, nuxt().given as never)).toThrow(/./)
})

// nitro's localFetch over a nuxt app: the pages, a gated one, recording what it was asked
const site = 'https://shop.test'
const fetched: { path: string; headers: Headers }[] = []
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  runtimeConfig.public = {}
})
beforeEach(() => {
  fetched.length = 0
  // a deployed site, whose links name its configured origin (md never links from a request's Host)
  vi.stubEnv('AFFORDANCES_ORIGIN', 'https://shop.test')
  setBuild({
    pages: ['/', '/cart', '/secret', '/admin', '/pages/about'],
    handlers: ['/llms.txt', '/llms-full.txt', '/api/cart'],
    exclude: ['/admin'],
  })
  // nitro's runs the app's middleware, md's among them, then the page, for a request it makes itself: no Host of the
  // caller's, over plain http, so its url is http://localhost/<path>
  const middleware = mdMiddleware()
  useLocalFetch(async (where, init) => {
    const headers = new Headers(init?.headers)
    const answered = await middleware({ method: 'GET', path: where, headers })
    if (answered) return answered
    fetched.push({ path: where, headers })
    const { pathname } = new URL(where, site)
    if (pathname === '/secret' && !headers.get('cookie'))
      return new Response(null, { status: 303, headers: { location: '/login' } })
    return new Response(page(pathname, `<h1>Page ${pathname}</h1><a href="/cart">Cart</a>`), {
      headers: { 'content-type': 'text/html' },
    })
  })
})
const event = (url: string, headers: Record<string, string> = {}): H3Event => ({
  method: 'GET',
  path: url,
  headers: new Headers({ host: 'shop.test', ...headers }),
  node: { req: { socket: { encrypted: true } } },
})

test('a twin renders its page in process through localFetch, given only its path; a gate holds for it', async () => {
  const middleware = mdMiddleware()
  for (const [url, headers] of [
    ['/cart.md', {}],
    ['/cart', { accept: 'text/markdown' }],
  ] as const) {
    const twin = (await middleware(event(url, headers)))!
    expect(twin.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
    const text = await twin.text()
    expect(text).toContain('# Page /cart')
    expect(text).toContain('[Cart](https://shop.test/cart.md)')
  }
  expect(fetched.map(({ path: where }) => where)).toEqual(['/cart', '/cart'])
  expect(fetched[0]!.headers.get('accept')).toBe('text/html')
  expect(fetched[0]!.headers.get('x-affordances-md-render')).toBe('1')
  const gated = (await middleware(event('/secret.md')))!
  expect(gated.status).toBe(303)
  expect(gated.headers.get('location')).toBe('/login')
  // the caller's cookie is md's to pass on, and it does
  const signed = (await middleware(event('/secret.md', { cookie: 'sid=1' })))!
  expect(await signed.text()).toContain('# Page /secret')
})

test("every other request goes on to the app: plain pages, excluded ones, nuxt's own urls, md's renders", async () => {
  const middleware = mdMiddleware()
  for (const [url, headers] of [
    ['/cart', {}],
    ['/admin.md', {}],
    ['/admin', { accept: 'text/markdown' }],
    ['/_nuxt/entry.js', { accept: 'text/markdown' }],
    ['/pages/about/_payload.json', { accept: 'text/markdown' }],
    ['/cart', { accept: 'text/markdown', 'x-affordances-md-render': '1' }],
  ] as const)
    expect({ url, response: await middleware(event(url, headers)) }).toEqual({
      url,
      response: undefined,
    })
  expect(fetched).toEqual([])
})

// a page's html as nuxt's renderer gives it to render:response
const html = () => ({
  body: page('Cart', '<h1>Cart</h1>'),
  headers: { 'content-type': 'text/html;charset=utf-8' },
})
test("a page's html gets its Link, Vary and a <link> in its head, once; other responses and excluded pages don't", () => {
  const cart = html()
  withTwin(cart, event('/cart'))
  expect(cart.headers).toEqual({
    'content-type': 'text/html;charset=utf-8',
    link: '</cart.md>; rel="alternate"; type="text/markdown"',
    vary: 'Accept',
  })
  expect(cart.body).toContain('<link rel="alternate" type="text/markdown" href="/cart.md"></head>')
  const twice = cart.body
  withTwin(cart, event('/cart'))
  expect(cart.body).toBe(twice)
  const admin = html()
  withTwin(admin, event('/admin'))
  expect(admin).toEqual(html())
  const payload = { body: '{}', headers: { 'content-type': 'application/json' } }
  withTwin(payload, event('/cart'))
  expect(payload).toEqual({ body: '{}', headers: { 'content-type': 'application/json' } })
})

test("llms.txt and llms-full.txt render each page in process, by its path, with none of the caller's cookies", async () => {
  const txt = await (await createLlmsTxtHandler()(event('/llms.txt', { cookie: 'sid=1' }))).text()
  expect(txt).toContain('[/cart](https://shop.test/cart.md)')
  expect(txt).not.toContain('/admin')
  const full = await (
    await createLlmsFullHandler()(event('/llms-full.txt', { cookie: 'sid=1' }))
  ).text()
  expect(full).toContain('# Page /cart')
  expect(full).not.toContain('# Page /secret')
  expect(fetched.length).toBeGreaterThan(0)
  // localFetch goes over the network for anything but a path
  expect(fetched.every(({ path: where }) => where.startsWith('/'))).toBe(true)
  expect(fetched.every(({ headers }) => !headers.get('cookie'))).toBe(true)
})

test("a page nitro prerenders is read at the site's url, given one, so its twin's links name the site", async () => {
  setBuild({ pages: ['/pages/about', '/cart'], site: 'https://shop.example' })
  const twin = (await mdMiddleware()(
    event('/pages/about.md', { 'x-nitro-prerender': '/pages/about.md' }),
  ))!
  const text = await twin.text()
  expect(text).toContain('url: "https://shop.example/pages/about"')
  expect(text).toContain('[Cart](https://shop.example/cart.md)')
  // on demand too: md's site comes before AFFORDANCES_ORIGIN
  const live = await (await mdMiddleware()(event('/cart.md')))!.text()
  expect(live).toContain('url: "https://shop.example/cart"')
})

test("llms-full.txt's links name the site the caller asked for, never the in-process fetch's localhost", async () => {
  const full = await (await createLlmsFullHandler()(event('/llms-full.txt'))).text()
  const links = [...full.matchAll(/\]\((https?:\/\/[^/)]+)/g)].map(([, origin]) => origin)
  expect(links.length).toBeGreaterThan(0)
  expect(new Set(links)).toEqual(new Set(['https://shop.test']))
})

test('a twin nitro prerenders for a site with no url links relative to the site, never the build host', async () => {
  setBuild({ pages: ['/pages/about', '/cart'] })
  const twin = (await mdMiddleware()(
    event('/pages/about.md', { host: 'localhost', 'x-nitro-prerender': '/pages/about.md' }),
  ))!
  const text = await twin.text()
  expect(text).toContain('url: "/pages/about"')
  expect(text).toContain('[Cart](/cart.md)')
  expect(twin.headers.get('link')).toBe('</pages/about>; rel="canonical"')
  expect(text).not.toMatch(
    /localhost|127\.0\.0\.1|sveltekit-prerender|no-origin\.invalid|https?:\/\//,
  )
  // a request that isn't nitro's prerender names the configured origin
  expect(await (await mdMiddleware()(event('/cart.md')))!.text()).toContain(
    'url: "https://shop.test/cart"',
  )
})

test("on demand, md's links name md's site, AFFORDANCES_ORIGIN, then siteUrl, and never a poisoned Host", async () => {
  vi.unstubAllEnvs()
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const poisoned = (url: string) => event(url, { host: 'evil.example' })
  // nothing configured: links relative to the site, said once
  const twin = (await mdMiddleware()(poisoned('/cart.md')))!
  const text = await twin.text()
  expect(text).toContain('url: "/cart"')
  expect(twin.headers.get('link')).toBe('</cart>; rel="canonical"')
  const txt = await (await createLlmsTxtHandler()(poisoned('/llms.txt'))).text()
  const full = await (await createLlmsFullHandler()(poisoned('/llms-full.txt'))).text()
  for (const answer of [text, txt, full]) {
    expect(answer).not.toContain('evil.example')
    expect(answer).not.toContain('no-origin.invalid')
  }
  expect(txt).toContain('](/cart.md)')
  expect(warn.mock.calls.filter(([m]) => String(m).includes('NUXT_PUBLIC_SITE_URL'))).toHaveLength(
    1,
  )
  // runtimeConfig.public.siteUrl, after AFFORDANCES_ORIGIN, after md's site
  runtimeConfig.public = { siteUrl: 'https://config.example/x' }
  expect(await (await mdMiddleware()(poisoned('/cart.md')))!.text()).toContain(
    'url: "https://config.example/cart"',
  )
  vi.stubEnv('AFFORDANCES_ORIGIN', 'https://env.example')
  expect(await (await mdMiddleware()(poisoned('/cart.md')))!.text()).toContain(
    'url: "https://env.example/cart"',
  )
  setBuild({ pages: ['/', '/cart'], site: 'https://site.example' })
  expect(await (await mdMiddleware()(poisoned('/cart.md')))!.text()).toContain(
    'url: "https://site.example/cart"',
  )
  // nuxt dev, where vite refuses a Host that isn't the server's own, links on the request's own url
  vi.unstubAllEnvs()
  runtimeConfig.public = {}
  setBuild({ pages: ['/', '/cart'] })
  vi.stubEnv('NODE_ENV', 'development')
  expect(await (await mdMiddleware()(event('/cart.md')))!.text()).toContain(
    'url: "https://shop.test/cart"',
  )
  vi.unstubAllEnvs()
  // workers, where the platform's url is the site's
  vi.stubGlobal('navigator', { userAgent: 'Cloudflare-Workers' })
  const web = {
    ...event('/cart.md'),
    web: { request: new Request('https://shop.workers.test/cart.md') },
  }
  expect(await (await mdMiddleware()(web))!.text()).toContain(
    'url: "https://shop.workers.test/cart"',
  )
})

test('a twin asked at //host/x.md, or with Accept at //host/x, never names that host, with a site configured', async () => {
  for (const [url, headers] of [
    ['//evil.example/cart.md', {}],
    ['///evil.example/cart.md', {}],
    ['//evil.example/cart', { accept: 'text/markdown' }],
  ] as const) {
    const answer = await mdMiddleware()(event(url, headers))
    if (!answer) continue
    expect((await answer.text()) + (answer.headers.get('link') ?? '')).not.toContain('evil.example')
  }
})

test('a markdown request at //, /// or //?a is answered, never a thrown 500', async () => {
  for (const at of ['//', '///', '//?a=1']) {
    const answer = await mdMiddleware()(event(at, { accept: 'text/markdown' }))
    expect([at, (answer?.status ?? 200) < 500]).toEqual([at, true])
  }
})
