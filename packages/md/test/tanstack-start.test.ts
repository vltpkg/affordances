import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  createLlmsFullHandler,
  createLlmsTxtHandler,
  tanstackReader,
  withMd,
} from '../src/tanstack-start/index.ts'
import { nextRoutes, type RouteNode, treeRoutes } from '../src/tanstack-start/routes.ts'
import { md } from '../src/tanstack-start/vite.ts'
import { setBuild } from './tanstack-build.ts'

const site = 'https://shop.test'
const page = (title: string, body: string) =>
  `<html><head><title>${title}</title></head><body><main>${body}</main></body></html>`

// a route as the generated tree has it: what update() set (id, path) over what its file gave createFileRoute
const route = (
  at: string | undefined,
  options: { component?: unknown; server?: { handlers?: unknown } } = { component: () => null },
  children: RouteNode[] = [],
): RouteNode => ({
  options: { ...(at === undefined ? { id: '/_layout' } : { id: at, path: at }), ...options },
  children: Object.fromEntries(children.map((child, i) => [String(i), child])),
})
const server = { server: { handlers: { GET: () => new Response('') } } }

// the example store's tree: pages, a dynamic product page, and llms.txt as a server route
const store = () =>
  route(undefined, {}, [
    route('/'),
    route('/cart'),
    route('/products/$slug'),
    route('/account/orders'),
    route('/llms.txt', server),
  ])

test('the tree as md reads it: next syntax, pathless layouts add nothing, a route without a component is a handler', () => {
  const tree = route(undefined, {}, [
    route('/'),
    route('/docs', undefined, [route('/'), route('/$slug')]),
    route(undefined, {}, [route('/settings')]),
    route('/files/$'),
    route('/posts/{-$category}'),
    route('/post-{$id}'),
    route('/llms[.]txt', server),
    route('/hybrid', { component: () => null, ...server }),
  ])
  expect(treeRoutes(tree)).toEqual({
    pages: [
      '/',
      '/[id]',
      '/docs',
      '/docs/[slug]',
      '/files/[...splat]',
      '/hybrid',
      '/posts',
      '/posts/[category]',
      '/settings',
    ],
    handlers: ['/llms.txt'],
  })
  // an array of children reads the same
  expect(treeRoutes({ children: [route('/a', undefined, [route('/b')])] }).pages).toEqual([
    '/a',
    '/a/b',
  ])
  expect(nextRoutes('/{-$lang}/docs/{-$v}')).toEqual([
    '/[lang]/docs/[v]',
    '/[lang]/docs',
    '/docs/[v]',
    '/docs',
  ])
})

// the app's fetch: every page from its own render, a gate on /secret (a cookie, as a request middleware would check),
// and what each call got
type Call = { url: string; headers: Headers; rest: unknown[] }
let calls: Call[]
const app = async (request: Request, ...rest: unknown[]) => {
  calls.push({
    url: new URL(request.url).pathname + new URL(request.url).search,
    headers: request.headers,
    rest,
  })
  const { pathname } = new URL(request.url)
  if (pathname.endsWith('.md'))
    return new Response('Not Found', { status: 404, headers: { 'content-type': 'text/html' } })
  if (pathname === '/secret' && !request.headers.get('cookie'))
    return new Response(page('Not found', '<h1>Not found</h1>'), {
      status: 404,
      headers: { 'content-type': 'text/html' },
    })
  if (pathname === '/api/cart') return Response.json({ items: [] })
  return new Response(page(pathname, `<h1>Page ${pathname}</h1><a href="/cart">Cart</a>`), {
    headers: { 'content-type': 'text/html; charset=utf-8', vary: 'Cookie' },
  })
}
beforeEach(() => {
  calls = []
  setBuild(
    route(undefined, {}, [...Object.values(store().children!), route('/secret'), route('/admin')]),
    { exclude: ['/admin/:path*'] },
  )
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test("llms.txt before any withMd: its pages come over the network, and it says why there's no markdown", async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const fetched: string[] = []
  vi.stubGlobal('fetch', async (request: Request) => {
    fetched.push(new URL(request.url).pathname)
    return new Response('', { status: 404 })
  })
  const llms = createLlmsTxtHandler()
  await llms(new Request(`${site}/llms.txt`))
  await llms(new Request(`${site}/llms.txt`))
  expect(fetched).toContain('/cart.md')
  expect(error).toHaveBeenCalledTimes(1)
  expect(String(error.mock.calls[0]![0])).toContain('withMd(handler.fetch)')
})

test("a page's html gets its Link and Vary: Accept, once; anything else is as the app sent it", async () => {
  const fetch = withMd(app)
  const cart = await fetch(new Request(`${site}/cart`))
  expect(cart.headers.get('link')).toBe('</cart.md>; rel="alternate"; type="text/markdown"')
  expect(cart.headers.get('vary')).toBe('Cookie, Accept')
  expect(await cart.text()).toContain('<h1>Page /cart</h1>')
  const product = await fetch(new Request(`${site}/products/tee?color=red`))
  expect(product.headers.get('link')).toBe(
    '</products/tee.md>; rel="alternate"; type="text/markdown"',
  )
  // json, an excluded page, a server route, and a url no route has
  for (const url of ['/api/cart', '/admin', '/llms.txt', '/nothing/here'])
    expect({ url, link: (await fetch(new Request(`${site}${url}`))).headers.get('link') }).toEqual({
      url,
      link: null,
    })
})

test('md({ link: false }) leaves the html as it is', async () => {
  setBuild(store(), { link: false })
  const cart = await withMd(app)(new Request(`${site}/cart`))
  expect(cart.headers.get('link')).toBeNull()
  expect(cart.headers.get('vary')).toBe('Cookie')
})

test("a twin renders its page in process, through the app's own fetch, with what the server passed", async () => {
  const context = { platform: 'node' }
  const fetch = withMd(app)
  for (const request of [
    new Request(`${site}/cart.md`),
    new Request(`${site}/cart`, { headers: { accept: 'text/markdown' } }),
  ]) {
    calls = []
    const twin = await fetch(request, context)
    expect(twin.status).toBe(200)
    expect(twin.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
    const text = await twin.text()
    expect(text).toContain('# Page /cart')
    // the page's own links point at their twins
    expect(text).toContain('[Cart](https://shop.test/cart.md)')
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe('/cart')
    expect(calls[0]!.headers.get('accept')).toBe('text/html')
    expect(calls[0]!.headers.get('x-affordances-md-render')).toBe('1')
    expect(calls[0]!.rest).toEqual([context])
  }
})

test("a page the app gates is gated for its markdown: the gate's answer, and the page with the caller's cookie", async () => {
  const fetch = withMd(app)
  const gated = await fetch(new Request(`${site}/secret.md`))
  expect(gated.status).toBe(404)
  expect(await gated.text()).not.toContain('Page /secret')
  const allowed = await fetch(new Request(`${site}/secret.md`, { headers: { cookie: 'a=1' } }))
  expect(allowed.status).toBe(200)
  expect(allowed.headers.get('cache-control')).toBe('private, no-store')
  expect(await allowed.text()).toContain('# Page /secret')
  expect(calls.at(-1)!.headers.get('cookie')).toBe('a=1')
})

test("md({ exclude }) and start's own requests get the app's answer, as if md weren't there", async () => {
  const fetch = withMd(app)
  const excluded = await fetch(new Request(`${site}/admin/users.md`))
  expect(excluded.status).toBe(404)
  expect(excluded.headers.get('content-type')).toBe('text/html')
  const negotiated = await fetch(
    new Request(`${site}/admin`, { headers: { accept: 'text/markdown' } }),
  )
  expect(negotiated.headers.get('content-type')).toBe('text/html; charset=utf-8')
  expect(negotiated.headers.get('link')).toBeNull()
  const serverFn = await fetch(
    new Request(`${site}/_serverFn/abc`, { headers: { accept: 'text/markdown' } }),
  )
  expect(serverFn.headers.get('content-type')).toBe('text/html; charset=utf-8')
  // each went to the app as it was asked, never through a render of md's
  expect(calls.map(({ url, headers }) => [url, headers.get('x-affordances-md-render')])).toEqual([
    ['/admin/users.md', null],
    ['/admin', null],
    ['/_serverFn/abc', null],
  ])
  expect(tanstackReader.passthrough(new Request(`${site}/_serverFn/abc`))).toBe(true)
  expect(tanstackReader.passthrough(new Request(`${site}/cart`))).toBe(false)
})

test('llms.txt lists the pages, not the excluded or the server routes, rendering each twin through withMd', async () => {
  withMd(app)
  const response = await createLlmsTxtHandler()(new Request(`${site}/llms.txt`))
  const text = await response.text()
  expect(text).toContain('[/cart](https://shop.test/cart.md)')
  expect(text).not.toContain('/admin')
  expect(text).not.toContain('/llms.txt.md')
  // each page's twin, then its page, both in process
  expect(calls.map(({ url }) => url)).toEqual(expect.arrayContaining(['/cart', '/secret']))
})

// a project for md()'s vite plugin: a route tree setting, and public/
const project = ({ tsr, files = [] }: { tsr?: object; files?: string[] } = {}) => {
  const root = mkdtempSync(path.join(tmpdir(), 'md-tanstack-'))
  if (tsr) writeFileSync(path.join(root, 'tsr.config.json'), JSON.stringify(tsr))
  for (const file of files) {
    mkdirSync(path.dirname(path.join(root, 'public', file)), { recursive: true })
    writeFileSync(path.join(root, 'public', file), '')
  }
  return root
}
const generated = (plugin: ReturnType<typeof md>, root: string, publicDir: string | false) => {
  plugin.configResolved({ root, publicDir, command: 'build' })
  const id = plugin.resolveId('virtual:affordances-md/tanstack-start')
  expect(id).toBe('\0virtual:affordances-md/tanstack-start')
  return plugin.load(id!)!
}

test("md()'s plugin: the route tree the router writes, public/'s files and md()'s options, for the server only", () => {
  const root = project({ files: ['robots.txt', 'docs/guide.pdf'] })
  const plugin = md({ exclude: ['/admin/:path*'], literalMd: ['/notes/:name'] })
  const source = generated(plugin, root, path.join(root, 'public'))
  expect(source).toContain(
    `export { routeTree } from ${JSON.stringify(path.join(root, 'src', 'routeTree.gen.ts'))}`,
  )
  const build = JSON.parse(/export const build = (.*)/.exec(source)![1]!)
  expect(build).toEqual({
    public: ['/docs/guide.pdf', '/robots.txt'],
    literal: ['/notes/:name'],
    aliases: [],
    exclude: ['/admin/:path*'],
    link: true,
    dev: false,
  })
  expect(plugin.configEnvironment('ssr', {})).toEqual({
    resolve: { noExternal: ['@affordances/md'] },
  })
  expect(plugin.configEnvironment('client', {})).toBeUndefined()
  expect(plugin.resolveId('./other')).toBeUndefined()
  expect(plugin.load('other')).toBeUndefined()
})

test("md()'s plugin finds the tree tsr.config.json names, or the one given, and reads no public/ when vite has none", () => {
  const root = project({ tsr: { generatedRouteTree: './app/tree.gen.ts' } })
  expect(generated(md(), root, false)).toContain(
    JSON.stringify(path.join(root, 'app', 'tree.gen.ts')),
  )
  expect(generated(md(), root, false)).toContain('"public":[]')
  expect(generated(md({ routeTree: 'gen/routes.ts' }), root, false)).toContain(
    JSON.stringify(path.join(root, 'gen', 'routes.ts')),
  )
})

test("md()'s plugin throws on a source the rules can't read, when vite loads its config", () => {
  expect(() => md({ exclude: ['/admin/:path('] })).toThrow(/./)
  expect(() => md({ aliases: { 'pkg/:name': '/package/:name' } })).toThrow(/isn't a path/)
})

test("md()'s plugin, under vite dev: a .md url that isn't a file in public/ goes to the server as a document", () => {
  const root = project({ files: ['notes.md'] })
  const plugin = md()
  plugin.configResolved({ root, publicDir: path.join(root, 'public'), command: 'serve' })
  let handle: Parameters<
    Parameters<typeof plugin.configureServer.handler>[0]['middlewares']['use']
  >[0]
  expect(plugin.configureServer.order).toBe('pre')
  expect(
    plugin.configureServer.handler({ middlewares: { use: (given) => (handle = given) } }),
  ).toBe(undefined)
  const dest = (url: string, headers: Record<string, string> = {}) => {
    const req = { url, headers: { ...headers } as Record<string, string | undefined> }
    let nexted = false
    handle(req, {}, () => (nexted = true))
    expect(nexted).toBe(true)
    return req.headers['sec-fetch-dest']
  }
  expect(dest('/cart.md?x=1')).toBe('document')
  expect(dest('/Index.MD')).toBe('document')
  // a real file, what a browser said, and anything else are left as they are
  expect(dest('/notes.md')).toBeUndefined()
  expect(dest('/cart.md', { 'sec-fetch-dest': 'image' })).toBe('image')
  expect(dest('/cart')).toBeUndefined()
  expect(dest('/../../etc/x.md')).toBe('document')
})

// a production server's request, sent with a Host of an attacker's: on node, start's request url is built from it
const poisoned = (at: string) =>
  new Request(`http://evil.example${at}`, { headers: { host: 'evil.example' } })
test("in production, md's links name md({ site }), then AFFORDANCES_ORIGIN, and never a poisoned Host", async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const tree = route(undefined, {}, Object.values(store().children!))
  // nothing configured: links relative to the site, said once; the pages render at the request's own origin
  setBuild(tree, { dev: false })
  const fetch = withMd(app)
  const twin = await fetch(poisoned('/cart.md'))
  const text = await twin.text()
  expect(text).toContain('url: "/cart"')
  expect(text).not.toContain('evil.example')
  expect(twin.headers.get('link')).toBe('</cart>; rel="canonical"')
  const llms = await (await createLlmsTxtHandler()(poisoned('/llms.txt'))).text()
  expect(llms).toContain('[/cart](/cart.md)')
  expect(llms).toContain('# This site')
  expect(llms).not.toContain('evil.example')
  const full = await (await createLlmsFullHandler()(poisoned('/llms-full.txt'))).text()
  expect(full).not.toContain('evil.example')
  expect(full).not.toContain('no-origin.invalid')
  expect(
    warn.mock.calls.filter(([m]) => String(m).includes("md({ site: 'https://shop.example' })")),
  ).toHaveLength(1)
  // md({ site }) first, then AFFORDANCES_ORIGIN
  for (const [given, env, own] of [
    ['https://shop.example/base', 'https://public.example', 'https://shop.example'],
    [undefined, 'https://public.example', 'https://public.example'],
  ] as const) {
    vi.stubEnv('AFFORDANCES_ORIGIN', env)
    setBuild(tree, { dev: false, ...(given && { site: new URL(given).origin }) })
    calls = []
    const configured = withMd(app)
    const twinText = await (await configured(poisoned('/cart.md'))).text()
    expect(twinText).toContain(`url: "${own}/cart"`)
    expect(twinText).not.toContain('evil.example')
    const index = await (await createLlmsTxtHandler()(poisoned('/llms.txt'))).text()
    expect(index).toContain(`[/cart](${own}/cart.md)`)
    expect(index).not.toContain('evil.example')
    vi.unstubAllEnvs()
  }
  // cloudflare's workers route only the site's own hostnames to it: there the request's url is the site's
  vi.stubGlobal('navigator', { userAgent: 'Cloudflare-Workers' })
  setBuild(tree, { dev: false })
  expect(await (await withMd(app)(new Request(`${site}/cart.md`))).text()).toContain(
    `url: "${site}/cart"`,
  )
})

test("md({ site })'s plugin: its origin only, and whether vite serves or builds", () => {
  const root = project()
  const plugin = md({ site: 'https://shop.example/base/' })
  plugin.configResolved({ root, publicDir: false, command: 'build' })
  const id = plugin.resolveId('virtual:affordances-md/tanstack-start')!
  expect(plugin.load(id)).toContain('"site":"https://shop.example","dev":false')
  plugin.configResolved({ root, publicDir: false, command: 'serve' })
  expect(plugin.load(id)).toContain('"dev":true')
})

test('a twin asked at //host/x with Accept, or //host/x.md, never names that host, with a site configured', async () => {
  vi.stubEnv('AFFORDANCES_ORIGIN', 'https://shop.example')
  setBuild(route(undefined, {}, Object.values(store().children!)), { dev: false })
  const fetch = withMd(app)
  for (const [requested, headers] of [
    ['//evil.example/cart', { accept: 'text/markdown' }],
    ['//evil.example/cart.md', {}],
    ['/.//evil.example/cart', { accept: 'text/markdown' }],
  ] as const) {
    const answer = await fetch(new Request(`${site}${requested}`, { headers }))
    expect((await answer.text()) + (answer.headers.get('link') ?? '')).not.toContain('evil.example')
  }
  vi.unstubAllEnvs()
})

test('a markdown request at //, /// or //?a is answered, never a thrown 500', async () => {
  vi.stubEnv('AFFORDANCES_ORIGIN', 'https://shop.example')
  setBuild(route(undefined, {}, Object.values(store().children!)), { dev: false })
  const fetch = withMd(app)
  for (const at of ['//', '///', '//?a=1']) {
    const answer = await fetch(
      new Request(`${site}${at}`, { headers: { accept: 'text/markdown' } }),
    )
    expect([at, answer.status < 500]).toEqual([at, true])
  }
  vi.unstubAllEnvs()
})
