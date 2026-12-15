import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, expect, test, vi } from 'vitest'
import { appRoutes, nextRoute } from '../src/astro-integration/build.ts'
import { md, type MdIntegration } from '../src/astro-integration/index.ts'

afterEach(() => {
  vi.restoreAllMocks()
  vi.resetModules()
})

const page = (title: string, body: string) =>
  `<html><head><title>${title}</title></head><body><main>${body}</main></body></html>`

test("astro's routes as md reads them: the app's own pages and endpoints, [...rest] as an optional catch-all", () => {
  expect(nextRoute('/docs/[...path]')).toBe('/docs/[[...path]]')
  expect(nextRoute('/products/[slug]')).toBe('/products/[slug]')
  const routes = appRoutes([
    { pattern: '/', type: 'page', origin: 'project', isPrerendered: true },
    { pattern: '/cart', type: 'page', origin: 'project', isPrerendered: false },
    { pattern: '/products/[slug]', type: 'page', origin: 'project', isPrerendered: true },
    { pattern: '/api/cart', type: 'endpoint', origin: 'project', isPrerendered: false },
    { pattern: '/404', type: 'page', origin: 'project', isPrerendered: true },
    { pattern: '/_actions/[...path]', type: 'endpoint', origin: 'internal', isPrerendered: false },
    { pattern: '/[...path].md', type: 'endpoint', origin: 'external', isPrerendered: false },
  ])
  expect(routes).toEqual({
    pages: ['/', '/cart', '/products/[slug]'],
    handlers: ['/api/cart'],
    prerendered: ['/', '/products/[slug]'],
  })
})

// md()'s hooks, run as astro runs them, over a project: its public/ and its built client directory
const project = () => {
  const root = mkdtempSync(path.join(tmpdir(), 'md-astro-'))
  mkdirSync(path.join(root, 'public'), { recursive: true })
  writeFileSync(path.join(root, 'public', 'robots.txt'), '')
  return root
}
type Setup = Parameters<MdIntegration['hooks']['astro:config:setup']>[0]
const setup = (integration: MdIntegration, root: string, site?: string) => {
  const calls = { middleware: [] as unknown[], routes: [] as unknown[], vite: [] as unknown[] }
  integration.hooks['astro:config:setup']({
    config: { root: pathToFileURL(`${root}/`), publicDir: pathToFileURL(`${root}/public/`), site },
    addMiddleware: (middleware) => calls.middleware.push(middleware),
    injectRoute: (route) => calls.routes.push(route),
    updateConfig: ({ vite }) => calls.vite.push(vite),
  } as Setup)
  integration.hooks['astro:routes:resolved']({
    routes: [
      { pattern: '/', type: 'page', origin: 'project', isPrerendered: true },
      { pattern: '/about', type: 'page', origin: 'project', isPrerendered: true },
      { pattern: '/admin', type: 'page', origin: 'project', isPrerendered: true },
      { pattern: '/cart', type: 'page', origin: 'project', isPrerendered: false },
    ],
  })
  return calls
}
// the files astro wrote for the prerendered pages, in both build formats
const built = (root: string) => {
  const dir = path.join(root, 'dist', 'client')
  mkdirSync(path.join(dir, 'admin'), { recursive: true })
  writeFileSync(
    path.join(dir, 'index.html'),
    page('Home', '<h1>Home</h1><a href="/about">About</a>'),
  )
  writeFileSync(path.join(dir, 'about.html'), page('About', '<h1>About us</h1>'))
  writeFileSync(path.join(dir, 'admin', 'index.html'), page('Admin', '<h1>Admin</h1>'))
  return { dir, url: pathToFileURL(`${dir}/`) }
}
const logger = () => ({ warn: vi.fn(), info: vi.fn() })
const done = (integration: MdIntegration, dir: URL, log = logger()) =>
  integration.hooks['astro:build:done']({
    dir,
    pages: [{ pathname: '' }, { pathname: 'about/' }, { pathname: 'admin/' }],
    logger: log,
  })

test("md()'s setup: its middleware first, a route for twin urls, and the build's routes for the server only", () => {
  const root = project()
  const calls = setup(md({ exclude: ['/admin'] }), root)
  expect(calls.middleware).toEqual([
    { entrypoint: '@affordances/md/astro/middleware', order: 'pre' },
  ])
  expect(calls.routes).toEqual([
    { pattern: '/[...path].md', entrypoint: '@affordances/md/astro/endpoint', prerender: false },
  ])
  const vite = calls.vite[0] as {
    ssr: unknown
    plugins: {
      resolveId: (id: string) => string | undefined
      load: (id: string) => string | undefined
    }[]
  }
  expect(vite.ssr).toEqual({ noExternal: ['@affordances/md'] })
  const [plugin] = vite.plugins
  const id = plugin!.resolveId('virtual:affordances-md/astro')!
  const build = JSON.parse(/export const build = (.*)/.exec(plugin!.load(id)!)![1]!)
  expect(build).toEqual({
    pages: ['/', '/about', '/admin', '/cart'],
    handlers: [],
    prerendered: ['/', '/about', '/admin'],
    public: ['/robots.txt'],
    literal: [],
    aliases: [],
    exclude: ['/admin'],
    link: true,
  })
  expect(plugin!.resolveId('other')).toBeUndefined()
})

test("at build: each prerendered page's twin beside its html, and its head's <link>, once, whatever the format", async () => {
  const root = project()
  const integration = md({ exclude: ['/admin'] })
  setup(integration, root, 'https://shop.test')
  const { dir, url } = built(root)
  const log = logger()
  await done(integration, url, log)
  expect(readFileSync(path.join(dir, 'index.md'), 'utf8')).toContain('# Home')
  expect(readFileSync(path.join(dir, 'index.md'), 'utf8')).toContain(
    '[About](https://shop.test/about.md)',
  )
  expect(readFileSync(path.join(dir, 'about.md'), 'utf8')).toContain(
    'url: "https://shop.test/about"',
  )
  const head = readFileSync(path.join(dir, 'about.html'), 'utf8')
  expect(head).toContain('<link rel="alternate" type="text/markdown" href="/about.md"></head>')
  // an excluded page: no twin, no link
  expect(existsSync(path.join(dir, 'admin.md'))).toBe(false)
  expect(readFileSync(path.join(dir, 'admin', 'index.html'), 'utf8')).not.toContain('text/markdown')
  expect(log.info).toHaveBeenCalledWith('wrote 2 markdown twins')
  // a rebuild over the same files keeps one link
  await done(integration, url)
  expect(readFileSync(path.join(dir, 'about.html'), 'utf8').match(/text\/markdown/g)).toHaveLength(
    1,
  )
})

test('at build: llms.txt and llms-full.txt from the twins, an on-demand page linked without its text', async () => {
  const root = project()
  const integration = md({ exclude: ['/admin'], llms: { txt: { summary: 'A shop.' } } })
  setup(integration, root, 'https://shop.test')
  const { dir, url } = built(root)
  await done(integration, url)
  const txt = readFileSync(path.join(dir, 'llms.txt'), 'utf8')
  expect(txt).toContain('> A shop.')
  expect(txt).toContain('[About](https://shop.test/about.md)')
  expect(txt).toContain('(https://shop.test/cart.md)')
  expect(txt).not.toContain('/admin')
  const full = readFileSync(path.join(dir, 'llms-full.txt'), 'utf8')
  expect(full).toContain('# About us')
  expect(full).not.toContain('/admin')
})

test("at build without the site's url: twins, and a warning instead of the llms files; llms: false writes none", async () => {
  const root = project()
  const integration = md()
  setup(integration, root)
  const { dir, url } = built(root)
  const log = logger()
  await done(integration, url, log)
  expect(existsSync(path.join(dir, 'about.md'))).toBe(true)
  // a twin written without the site's url links relative to the site, never to a localhost of the build's
  const home = readFileSync(path.join(dir, 'index.md'), 'utf8')
  expect(home).toContain('url: "/"')
  expect(home).toContain('[About](/about.md)')
  expect(home).not.toMatch(
    /localhost|127\.0\.0\.1|sveltekit-prerender|no-origin\.invalid|https?:\/\//,
  )
  expect(existsSync(path.join(dir, 'llms.txt'))).toBe(false)
  const warned = log.warn.mock.calls.map(([message]) => String(message))
  expect(warned.some((message) => message.includes('relative to the site'))).toBe(true)
  expect(warned.some((message) => message.includes('Set site in astro.config'))).toBe(true)
  const off = md({ llms: false })
  setup(off, project(), 'https://shop.test')
  const other = built(project())
  await done(off, other.url)
  expect(existsSync(path.join(other.dir, 'llms.txt'))).toBe(false)
})

test("md({ link: false }) writes the twins without touching the pages' html; a bad source throws at config", async () => {
  const root = project()
  const integration = md({ link: false })
  setup(integration, root, 'https://shop.test')
  const { dir, url } = built(root)
  await done(integration, url)
  expect(existsSync(path.join(dir, 'about.md'))).toBe(true)
  expect(readFileSync(path.join(dir, 'about.html'), 'utf8')).not.toContain('text/markdown')
  expect(() => md({ exclude: ['/admin/:path('] })).toThrow(/./)
})

test("the static Link, where the adapter serves astro's static headers", () => {
  const integration = md()
  setup(integration, project())
  const headers = new Headers()
  const other = new Headers()
  integration.hooks['astro:build:generated']({
    routeToHeaders: new Map([
      ['/about/', { headers }],
      ['/api/cart', { headers: other }],
    ]),
  })
  expect(headers.get('link')).toBe('</about.md>; rel="alternate"; type="text/markdown"')
  expect(other.get('link')).toBeNull()
})

// the middleware over a build: astro's pipeline renders the app's pages (a gate on /secret), md answers the rest
const middleware = async (given: { site?: string } = {}) => {
  // fresh copies, the ones the middleware imports: each test's modules are reset
  vi.resetModules()
  const { setBuild } = await import('./astro-build.ts')
  const { setPipeline } = await import('./astro-fetch.ts')
  setBuild({
    pages: ['/', '/cart', '/secret', '/admin', '/about'],
    prerendered: ['/about'],
    exclude: ['/admin'],
    ...given,
  })
  const seen: { url: string; headers: Headers }[] = []
  setPipeline(async (request) => {
    const { pathname } = new URL(request.url)
    seen.push({ url: pathname, headers: request.headers })
    if (pathname === '/about') return new Response('', { status: 404 })
    if (pathname === '/secret' && !request.headers.get('cookie'))
      return new Response(page('Not found', '<h1>Not found</h1>'), {
        status: 404,
        headers: { 'content-type': 'text/html' },
      })
    return new Response(page(pathname, `<h1>Page ${pathname}</h1>`), {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })
  })
  const { onRequest } = await import('../src/astro-integration/middleware.ts')
  return { onRequest, seen }
}
const site = 'https://shop.test'
const html = () =>
  new Response(page('page', '<h1>page</h1>'), { headers: { 'content-type': 'text/html' } })

test("on demand: a twin renders its page in astro's pipeline, in process; the app's gate holds", async () => {
  const { onRequest, seen } = await middleware()
  const next = vi.fn(async () => html())
  for (const request of [
    new Request(`${site}/cart.md`),
    new Request(`${site}/cart`, { headers: { accept: 'text/markdown' } }),
  ]) {
    const twin = await onRequest({ request }, next)
    expect(twin.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
    expect(await twin.text()).toContain('# Page /cart')
  }
  expect(next).not.toHaveBeenCalled()
  expect(seen.map(({ url }) => url)).toEqual(['/cart', '/cart'])
  expect(seen[0]!.headers.get('accept')).toBe('text/html')
  expect(seen[0]!.headers.get('x-affordances-md-render')).toBe('1')
  const gated = await onRequest({ request: new Request(`${site}/secret.md`) }, next)
  expect(gated.status).toBe(404)
  const allowed = await onRequest(
    { request: new Request(`${site}/secret.md`, { headers: { cookie: 'a=1' } }) },
    next,
  )
  expect(await allowed.text()).toContain('# Page /secret')
})

test("on demand: a page's html gets its Link and Vary; excluded pages, astro's own urls and md's renders pass by", async () => {
  const { onRequest } = await middleware()
  const cart = await onRequest({ request: new Request(`${site}/cart`) }, async () => html())
  expect(cart.headers.get('link')).toBe('</cart.md>; rel="alternate"; type="text/markdown"')
  expect(cart.headers.get('vary')).toBe('Accept')
  const asked: string[] = []
  const next = async () => {
    asked.push('next')
    return html()
  }
  for (const [url, headers] of [
    ['/admin.md', {}],
    ['/admin', { accept: 'text/markdown' }],
    ['/_actions/addToCart', { accept: 'text/markdown' }],
    ['/_server-islands/Cart', { accept: 'text/markdown' }],
    ['/cart', { 'x-affordances-md-render': '1', accept: 'text/markdown' }],
  ] as const) {
    const response = await onRequest({ request: new Request(`${site}${url}`, { headers }) }, next)
    expect({ url, type: response.headers.get('content-type') }).toEqual({ url, type: 'text/html' })
  }
  expect(asked).toHaveLength(5)
  expect(
    (await onRequest({ request: new Request(`${site}/admin`) }, next)).headers.get('link'),
  ).toBeNull()
})

test("under astro dev, a prerendered page isn't in the pipeline, so its twin's page comes from the dev server", async () => {
  vi.stubEnv('DEV', true)
  const fetched: string[] = []
  vi.stubGlobal('fetch', async (url: URL) => {
    fetched.push(new URL(url).pathname)
    return new Response(page('About', '<h1>About us</h1>'), {
      headers: { 'content-type': 'text/html' },
    })
  })
  const { onRequest } = await middleware()
  const twin = await onRequest({ request: new Request(`${site}/about.md`) }, async () => html())
  expect(await twin.text()).toContain('# About us')
  expect(fetched).toEqual(['/about'])
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

test('in a production build there is no dev-server fallback: a prerendered page missing from the pipeline is a 404', async () => {
  vi.stubEnv('DEV', false)
  const fetched: string[] = []
  vi.stubGlobal('fetch', async (url: URL) => {
    fetched.push(new URL(url).pathname)
    return new Response('', { status: 200 })
  })
  const { onRequest } = await middleware()
  const twin = await onRequest({ request: new Request(`${site}/about.md`) }, async () => html())
  expect(twin.status).toBe(404)
  expect(fetched).toEqual([])
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

test("a missing page's twin is a markdown 404, also when the page answers astro's empty 404", async () => {
  const { onRequest } = await middleware()
  const { setPipeline } = await import('./astro-fetch.ts')
  // a dynamic page with no product: return new Response(null, { status: 404 }), astro's cue for its 404 page
  setPipeline(async () => new Response(null, { status: 404 }))
  for (const request of [
    new Request(`${site}/cart.md`),
    new Request(`${site}/cart`, { headers: { accept: 'text/markdown' } }),
  ]) {
    const missing = await onRequest({ request }, async () => html())
    expect(missing.status).toBe(404)
    expect(missing.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
    expect(await missing.text()).toContain('# Not found')
  }
})

test('llms.txt and llms-full.txt on demand: each page in process, linked on the origin asked, a prerendered page without its text', async () => {
  // a production build, where a prerendered page isn't in the pipeline and has no dev-server fallback
  vi.stubEnv('DEV', false)
  await middleware()
  const { createLlmsFullHandler, createLlmsTxtHandler } =
    await import('../src/astro-integration/llms.ts')
  const asked = 'http://127.0.0.2:4411'
  const txt = await (
    await createLlmsTxtHandler()({
      request: new Request(`${asked}/llms.txt`, { headers: { host: '127.0.0.2:4411' } }),
    })
  ).text()
  expect(txt).toContain(`[/cart](${asked}/cart.md)`)
  expect(txt).not.toContain('/admin')
  const full = await (
    await createLlmsFullHandler()({
      request: new Request(`${asked}/llms-full.txt`, { headers: { host: '127.0.0.2:4411' } }),
    })
  ).text()
  expect(full).toContain('# Page /cart')
  // the prerendered /about isn't in the pipeline: no text, and never a Not found in its place
  expect(full).not.toContain('# Page /about')
  expect(full).not.toContain('Not found')
  // every absolute url in it (each page's heading, and its links) names the origin the file was asked for
  const origins = new Set([...full.matchAll(/https?:\/\/[^/)\s]+/g)].map(([origin]) => origin))
  expect(origins).toEqual(new Set([asked]))
  vi.unstubAllEnvs()
})

// astro builds a request's url from its Host only when security.allowedDomains lets it; otherwise localhost and its
// own port. a twin's and the llms files' links follow the trusted url, else the site's own origin, else no origin
const untrusted = (at: string) =>
  new Request(`http://localhost:4411${at}`, { headers: { host: 'evil.example' } })
const llms = async () => import('../src/astro-integration/llms.ts')
const linksOf = async (response: Response) => {
  const text = await response.text()
  return { text, origins: new Set([...text.matchAll(/https?:\/\/[^/)\s"]+/g)].map(([o]) => o)) }
}

test('links name the trusted url, AFFORDANCES_ORIGIN, then site, then no origin, and never a poisoned Host', async () => {
  vi.stubEnv('DEV', false)
  // trusted: astro built the url from the Host it was sent
  {
    const { onRequest } = await middleware()
    const trusted = new Request('http://127.0.0.2:4411/cart.md', {
      headers: { host: '127.0.0.2:4411' },
    })
    expect(
      (await linksOf(await onRequest({ request: trusted }, async () => html()))).origins,
    ).toEqual(new Set(['http://127.0.0.2:4411']))
  }
  // untrusted, with site: site's origin, in the twin and both llms files
  for (const [env, own] of [
    [undefined, 'https://shop.test'],
    ['https://public.example', 'https://public.example'],
  ] as const) {
    if (env) vi.stubEnv('AFFORDANCES_ORIGIN', env)
    const { onRequest } = await middleware({ site: 'https://shop.test' })
    const { createLlmsTxtHandler, createLlmsFullHandler } = await llms()
    for (const response of [
      await onRequest({ request: untrusted('/cart.md') }, async () => html()),
      await createLlmsTxtHandler()({ request: untrusted('/llms.txt') }),
      await createLlmsFullHandler()({ request: untrusted('/llms-full.txt') }),
    ]) {
      const { text, origins } = await linksOf(response)
      expect(origins).toEqual(new Set([own]))
      expect(text).not.toContain('evil.example')
      expect(text).not.toContain('localhost')
    }
    vi.unstubAllEnvs()
    vi.stubEnv('DEV', false)
  }
  // untrusted, nothing configured: links relative to the site, with no origin at all
  {
    const { onRequest } = await middleware()
    const { createLlmsTxtHandler, createLlmsFullHandler } = await llms()
    for (const response of [
      await onRequest({ request: untrusted('/cart.md') }, async () => html()),
      await createLlmsTxtHandler()({ request: untrusted('/llms.txt') }),
      await createLlmsFullHandler()({ request: untrusted('/llms-full.txt') }),
    ]) {
      const canonical = response.headers.get('link') ?? ''
      const { text, origins } = await linksOf(response)
      expect(origins).toEqual(new Set())
      expect(text).not.toContain('evil.example')
      expect(canonical).not.toMatch(/https?:\/\//)
    }
    const txt = await (await createLlmsTxtHandler()({ request: untrusted('/llms.txt') })).text()
    expect(txt).toContain('[/cart](/cart.md)')
    expect(txt).not.toContain('localhost')
  }
  vi.unstubAllEnvs()
})
