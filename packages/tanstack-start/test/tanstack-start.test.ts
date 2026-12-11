import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { MEDIA_TYPE } from '@affordances/protocol'
import { redirect as routerRedirect } from '@tanstack/react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { createAffordances, redirect } from '../src/index.ts'
import { patterns, treeRoutes } from '../src/routes.ts'
import { affordances as middleware } from '../src/server.ts'
import { affordances as plugin, generate, routeTreeOf, scan } from '../src/vite.ts'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

// a tree as the router generates it: flat and nested routes, a pathless layout, an index under a parent
const TREE = `import { Route as rootRouteImport } from './routes/__root'
import { Route as CartRouteImport } from './routes/cart'
import { Route as AuthRouteImport } from './routes/_auth'
import { Route as AuthSettingsRouteImport } from './routes/_auth/settings'
import { Route as DocsRouteImport } from './routes/docs'
import { Route as DocsIndexRouteImport } from './routes/docs/index'
import { Route as DocsSlugRouteImport } from './routes/docs/$slug'
import { Route as LangPostsRouteImport } from './routes/{-$lang}/posts'
import { Route as LlmsDottxtRouteImport } from './routes/llms[.]txt'

const CartRoute = CartRouteImport.update({ id: '/cart', path: '/cart', getParentRoute: () => rootRouteImport } as any)
const AuthRoute = AuthRouteImport.update({ id: '/_auth', getParentRoute: () => rootRouteImport } as any)
const AuthSettingsRoute = AuthSettingsRouteImport.update({ id: '/settings', path: '/settings', getParentRoute: () => AuthRoute } as any)
const DocsRoute = DocsRouteImport.update({ id: '/docs', path: '/docs', getParentRoute: () => rootRouteImport } as any)
const DocsIndexRoute = DocsIndexRouteImport.update({ id: '/', path: '/', getParentRoute: () => DocsRoute } as any)
const DocsSlugRoute = DocsSlugRouteImport.update({ id: '/$slug', path: '/$slug', getParentRoute: () => DocsRoute } as any)
const LangPostsRoute = LangPostsRouteImport.update({ id: '/{-$lang}/posts', path: '/{-$lang}/posts', getParentRoute: () => rootRouteImport } as any)
const LlmsDottxtRoute = LlmsDottxtRouteImport.update({ id: '/llms.txt', path: '/llms.txt', getParentRoute: () => rootRouteImport } as any)
export const routeTree = rootRouteImport._addFileChildren({})
`

test("the route tree's files and full paths, and each as core's patterns", () => {
  const routes = treeRoutes('/app/src/routeTree.gen.ts', TREE)
  expect(routes).toEqual([
    { file: '/app/src/routes/cart', fullPath: '/cart' },
    { file: '/app/src/routes/_auth', fullPath: '/' },
    { file: '/app/src/routes/_auth/settings', fullPath: '/settings' },
    { file: '/app/src/routes/docs', fullPath: '/docs' },
    { file: '/app/src/routes/docs/index', fullPath: '/docs' },
    { file: '/app/src/routes/docs/$slug', fullPath: '/docs/$slug' },
    { file: '/app/src/routes/{-$lang}/posts', fullPath: '/{-$lang}/posts' },
    { file: '/app/src/routes/llms[.]txt', fullPath: '/llms.txt' },
  ])
  expect(patterns('/docs/$slug')).toEqual(['/docs/[slug]'])
  expect(patterns('/{-$lang}/posts')).toEqual(['/[lang]/posts', '/posts'])
  expect(patterns('/files/$')).toEqual(['/files/[...splat]'])
  expect(patterns('/post-{$id}')).toEqual(['/[id]'])
  expect(patterns('/llms[.]txt')).toEqual(['/llms.txt'])
  expect(patterns('/')).toEqual(['/'])
})

// a project: the tree, and route files with their state and actions beside them
const project = (files: Record<string, string>, tree = TREE) => {
  const root = mkdtempSync(path.join(tmpdir(), 'affordances-tanstack-'))
  writeFileSync(path.join(root, 'package.json'), '{}')
  mkdirSync(path.join(root, 'src'), { recursive: true })
  writeFileSync(path.join(root, 'src', 'routeTree.gen.ts'), tree)
  for (const [file, source] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    writeFileSync(path.join(root, file), source)
  }
  return root
}
const STATE = 'export default defineState(() => ({}))\n'
const ACTIONS =
  "export const add = defineAction({ name: 'add', input: z.object({}), run: () => {} })\n"

test('scan: each route with a -<file>.state or -<file>.actions beside it, on each of its patterns', () => {
  const root = project({
    'src/routes/-cart.state.ts': STATE,
    'src/routes/-cart.actions.ts': ACTIONS,
    'src/routes/docs/-$slug.state.ts': STATE,
    'src/routes/{-$lang}/-posts.actions.ts': ACTIONS,
    // not beside a route file of that name: no route has it
    'src/routes/-nothing.state.ts': STATE,
  })
  expect(scan(root, routeTreeOf(root))).toEqual([
    {
      route: '/[lang]/posts',
      actions: {
        file: 'src/routes/{-$lang}/-posts.actions',
        exports: [{ local: 'add', name: 'add' }],
      },
    },
    {
      route: '/cart',
      state: 'src/routes/-cart.state',
      actions: { file: 'src/routes/-cart.actions', exports: [{ local: 'add', name: 'add' }] },
    },
    { route: '/docs/[slug]', state: 'src/routes/docs/-$slug.state' },
    {
      route: '/posts',
      actions: {
        file: 'src/routes/{-$lang}/-posts.actions',
        exports: [{ local: 'add', name: 'add' }],
      },
    },
  ])
  // the manifest module, written once and again only when it changes
  const out = generate(root, routeTreeOf(root), { name: 'Shop' })
  const code = readFileSync(out, 'utf8')
  expect(code).toContain("import state1 from '../src/routes/-cart.state'")
  expect(code).toContain('name: "Shop"')
  expect(code).toContain("import type { Manifest } from '@affordances/tanstack-start'")
  // no tree yet (the router writes it as vite starts): no routes
  rmSync(path.join(root, 'src', 'routeTree.gen.ts'))
  expect(scan(root, routeTreeOf(root))).toEqual([])
})

test('scan: two route files on one url is an error, as is an action name used twice', () => {
  const twice = project({
    'src/routes/docs/-index.state.ts': STATE,
    'src/routes/-docs.state.ts': STATE,
  })
  expect(() => scan(twice, routeTreeOf(twice))).toThrow(/graph is on \/docs already/)
  const names = project({
    'src/routes/-cart.actions.ts': ACTIONS + ACTIONS.replace('const add', 'const other'),
  })
  expect(() => scan(names, routeTreeOf(names))).toThrow(/two actions are named add/)
})

test('the plugin: the tree tsr.config.json names, its module for the server only, and a dev change rewrites it', () => {
  const root = project({ 'src/routes/-cart.state.ts': STATE })
  writeFileSync(
    path.join(root, 'tsr.config.json'),
    JSON.stringify({ generatedRouteTree: './src/routeTree.gen.ts' }),
  )
  const it = plugin({ name: 'Shop' })
  it.configResolved({ root })
  it.buildStart()
  const manifest = path.join(root, '.affordances', 'manifest.ts')
  expect(it.resolveId('virtual:affordances/tanstack-start')).toBe(
    '\0virtual:affordances/tanstack-start',
  )
  expect(it.load('\0virtual:affordances/tanstack-start')).toBe(
    `export { manifest } from ${JSON.stringify(manifest)}`,
  )
  expect(it.resolveId('./x')).toBeUndefined()
  expect(it.configEnvironment('ssr', {})).toEqual({
    resolve: { noExternal: ['@affordances/tanstack-start'] },
  })
  expect(it.configEnvironment('client', {})).toBeUndefined()
  // a new actions file beside cart.tsx shows up in the manifest
  const listeners: ((file: string) => void)[] = []
  it.configureServer({ watcher: { on: (_, listener) => listeners.push(listener) } })
  const actions = path.join(root, 'src', 'routes', '-cart.actions.ts')
  writeFileSync(actions, ACTIONS)
  for (const listener of listeners) listener(actions)
  expect(readFileSync(manifest, 'utf8')).toContain("from '../src/routes/-cart.actions'")
  expect(routeTreeOf(root, 'gen/tree.ts')).toBe(path.join(root, 'gen', 'tree.ts'))
})

// the middleware over a small manifest: a cart page with a graph, a page without one
type Session = { id: string }
const { defineAction, defineState } = createAffordances<Session>({
  auth: (request) => {
    const id = /sid=(\w+)/.exec(request.headers.get('cookie') ?? '')?.[1]
    return id ? { id } : null
  },
})
const carts: Record<string, number> = {}
const cart = defineState(({ ctx }) => ({ count: carts[ctx.session?.id ?? ''] ?? 0 }))
const add = defineAction({
  name: 'add',
  description: 'Add one, a button only',
  ui: true,
  input: z.object({}),
  run: (_, ctx) => {
    carts[ctx.session!.id] = (carts[ctx.session!.id] ?? 0) + 1
  },
})
const checkout = defineAction({
  name: 'checkout',
  description: 'Go to checkout',
  input: z.object({}),
  expose: 'public',
  run: () => {
    throw routerRedirect({ to: '/checkout' })
  },
})
const order = defineAction({
  name: 'order',
  description: 'Orders',
  input: z.object({}),
  expose: 'public',
  run: () => redirect('/orders'),
})
const manifest = {
  name: 'Shop',
  routes: { '/cart': { state: cart, actions: [add, checkout, order] } },
}

const site = 'https://shop.test'
const page = () =>
  new Response('<h1>A page</h1>', { headers: { 'content-type': 'text/html; charset=utf-8' } })
const run = async (handle: ReturnType<typeof middleware>, url: string, init: RequestInit = {}) => {
  const next = vi.fn(() => ({ response: page() }))
  const result = await handle({ request: new Request(`${site}${url}`, init), next })
  return { response: result instanceof Response ? result : result.response, next }
}

test("a page's graph at its own url, the site index, and the Link on its html; other pages are left alone", async () => {
  const handle = middleware({ manifest })
  const graph = await run(handle, '/cart', { headers: { accept: MEDIA_TYPE } })
  expect(graph.next).not.toHaveBeenCalled()
  expect(await graph.response.json()).toMatchObject({ page: '/cart', entities: { count: 0 } })
  expect((await run(handle, '/cart?affordances=1')).response.headers.get('content-type')).toBe(
    MEDIA_TYPE,
  )
  const index = await run(handle, '/.well-known/affordances.json')
  expect(await index.response.json()).toMatchObject({ name: 'Shop', routes: [{ route: '/cart' }] })

  const html = await run(handle, '/cart')
  expect(html.next).toHaveBeenCalledOnce()
  expect(html.response.headers.get('link')).toBe('<?affordances=1>; rel="affordances"')
  expect(html.response.headers.get('vary')).toBe('Accept')
  // a page with no graph: its own answer, even asked for the graph
  for (const init of [{}, { headers: { accept: MEDIA_TYPE } }]) {
    const other = await run(handle, '/about', init)
    expect(other.next).toHaveBeenCalledOnce()
    expect(other.response.headers.get('link')).toBeNull()
  }
})

test("calls at the page's url: an agent's under agent rules, a page's own in ui mode; redirects either way", async () => {
  const handle = middleware({ manifest })
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    run(handle, '/cart', {
      method: 'POST',
      headers: { 'content-type': MEDIA_TYPE, cookie: 'sid=a', origin: site, ...headers },
      body: JSON.stringify(body),
    })
  const agent = await post({ action: 'add', input: {} })
  expect(agent.response.status).toBe(404)
  const ui = await post(
    { action: 'add', input: {} },
    { 'x-affordances-via': 'ui', 'sec-fetch-site': 'same-origin' },
  )
  expect(ui.response.headers.get('x-affordances-via')).toBe('ui')
  expect(await ui.response.json()).toEqual({ ok: true, changed: { count: 1 } })
  // router's redirect(), and core's
  expect(await (await post({ action: 'checkout', input: {} })).response.json()).toEqual({
    ok: true,
    redirect: '/checkout',
  })
  expect(await (await post({ action: 'order', input: {} })).response.json()).toEqual({
    ok: true,
    redirect: '/orders',
  })
})

test('AFFORDANCES_ORIGIN is the configured origin: behind a proxy its Origin admits ui mode, a rebound name never', async () => {
  vi.stubEnv('AFFORDANCES_ORIGIN', site)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const handle = middleware({ manifest })
  const call = (url: string, origin: string) =>
    handle({
      request: new Request(url, {
        method: 'POST',
        headers: {
          'content-type': MEDIA_TYPE,
          cookie: 'sid=b',
          origin,
          'sec-fetch-site': 'same-origin',
          'x-affordances-via': 'ui',
        },
        body: JSON.stringify({ action: 'add', input: {} }),
      }),
      next: () => ({ response: page() }),
    }) as Promise<Response>
  expect((await call('http://10.0.0.7:3000/cart', site)).headers.get('x-affordances-via')).toBe(
    'ui',
  )
  expect(
    (await call('http://evil.test/cart', 'http://evil.test')).headers.get('x-affordances-via'),
  ).toBe('agent')
})

test('production without an origin says once how to set one, and keeps ui mode on', async () => {
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('AFFORDANCES_ORIGIN', '')
  const info = vi.spyOn(console, 'info').mockImplementation(() => {})
  // its own module, so the once-per-process line hasn't been said yet
  vi.resetModules()
  const { affordances: fresh } = await import('../src/server.ts')
  const handle = fresh({ manifest })
  for (let i = 0; i < 2; i += 1) {
    const result = (await handle({
      request: new Request(`${site}/cart`, {
        method: 'POST',
        headers: {
          'content-type': MEDIA_TYPE,
          cookie: 'sid=c',
          origin: site,
          'x-affordances-via': 'ui',
        },
        body: JSON.stringify({ action: 'add', input: {} }),
      }),
      next: () => ({ response: page() }),
    })) as Response
    expect(result.headers.get('x-affordances-via')).toBe('ui')
  }
  expect(info).toHaveBeenCalledTimes(1)
  expect(String(info.mock.calls[0]![0])).toContain('AFFORDANCES_ORIGIN')
})
