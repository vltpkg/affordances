import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { deployedAt } from './next-site.ts'
import { type Config, createLlmsTxtHandler, createMdHandler, md } from '../src/next/index.ts'
import { mdLink, mdRewrite } from '../src/next/proxy.ts'
import {
  ALIASES_ENV,
  EXCLUDE_ENV,
  LITERAL_ENV,
  PUBLIC_ENV,
  ROUTES_ENV,
} from '../src/next/routes.ts'
import { hasTwin } from '../src/next/rules.ts'
import { linkFor, negotiate } from '../src/server/rules.ts'
import { routes as authored } from './markdown-routes.ts'

const site = 'https://shop.test'
deployedAt(site)
const page = (body: string) =>
  `<html><head><title>Page</title></head><body><main>${body}</main></body></html>`

// the reporter's app: an admin ui at /admin/** and an api at /payload-api/**, beside the site's own pages
const EXCLUDE = ['/admin/:path*', '/payload-api/:path*']
let seen: { url: string; headers: Headers }[]
beforeEach(() => {
  seen = []
  vi.stubEnv(ROUTES_ENV, JSON.stringify(['/', '/docs/[slug]', '/admin/[[...segments]]']))
  vi.stubEnv(EXCLUDE_ENV, JSON.stringify(EXCLUDE))
  vi.stubGlobal('fetch', async (url: URL, init: RequestInit) => {
    const headers = new Headers(init.headers)
    seen.push({ url: new URL(url).pathname + new URL(url).search, headers })
    const { pathname } = new URL(url)
    if (pathname.endsWith('.md') && !pathname.startsWith('/admin/'))
      return new Response('not found', { status: 404, headers: { 'content-type': 'text/html' } })
    return new Response(
      page(`<h1>${pathname}</h1><a href="/admin">Admin</a> <a href="/docs/a">A</a>`),
      {
        headers: { 'content-type': 'text/html', 'x-page': 'own' },
      },
    )
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  for (const route of Object.keys(authored)) delete authored[route]
})

test("an excluded page has no twin: .md and Accept: text/markdown get the url as asked, as if md weren't there", async () => {
  const handler = createMdHandler()
  // /admin/users.md: next routes it to the admin page's catch-all, as it would without md
  const twin = await handler(new Request(`${site}/admin/users.md?tab=1`))
  expect(seen.map(({ url }) => url)).toEqual(['/admin/users.md?tab=1'])
  expect(seen[0]!.headers.get('x-affordances-md-render')).toBe('1')
  expect(twin.headers.get('content-type')).toBe('text/html')
  expect(twin.headers.get('x-page')).toBe('own')
  expect(await twin.text()).toContain('<h1>/admin/users.md</h1>')
  seen = []
  const negotiated = await handler(
    new Request(`${site}/admin/users`, { headers: { accept: 'text/markdown' } }),
  )
  expect(seen.map(({ url }) => url)).toEqual(['/admin/users'])
  expect(negotiated.headers.get('content-type')).toBe('text/html')
  expect(negotiated.headers.has('x-affordances-md-uncached')).toBe(false)
  // the excluded section's own root, and the api
  seen = []
  await handler(new Request(`${site}/admin.md`))
  await handler(new Request(`${site}/payload-api/users`, { headers: { accept: 'text/markdown' } }))
  expect(seen.map(({ url }) => url)).toEqual(['/admin.md', '/payload-api/users'])
})

test("a page that isn't excluded converts as before, and its links to an excluded page stay as they are", async () => {
  const response = await createMdHandler()(new Request(`${site}/docs/a.md`))
  expect(response.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
  const markdown = await response.text()
  expect(markdown).toContain('[Admin](https://shop.test/admin)')
  expect(markdown).toContain('[A](https://shop.test/docs/a.md)')
})

test('an excluded page is no markdown request to a proxy, gets no Link, and no twin anywhere', () => {
  expect(mdRewrite(new Request(`${site}/admin/users.md`))).toBeUndefined()
  expect(
    mdRewrite(new Request(`${site}/admin/users`, { headers: { accept: 'text/markdown' } })),
  ).toBeUndefined()
  expect(mdLink(new Request(`${site}/admin/users`))).toBeUndefined()
  expect(mdLink(new Request(`${site}/docs/a`))).toBe(
    '</docs/a.md>; rel="alternate"; type="text/markdown"',
  )
  expect(hasTwin('/admin')).toBe(false)
  expect(hasTwin('/admin/users')).toBe(false)
  expect(hasTwin('/docs/a')).toBe(true)
  // md/server's own, as other adapters call them
  const routes = {
    pages: ['/', '/admin'],
    handlers: [],
    public: [],
    literal: [],
    aliases: [],
    exclude: EXCLUDE,
  }
  expect(negotiate(routes, new Request(`${site}/admin.md`))).toBeUndefined()
  expect(negotiate(routes, new Request(`${site}/index.md`))).toBe('/')
  expect(linkFor(routes, new URL(`${site}/admin`))).toBeUndefined()
})

const listed = async (options: Parameters<typeof createLlmsTxtHandler>[0] = {}) => {
  seen = []
  const text = await (await createLlmsTxtHandler(options)(new Request(`${site}/llms.txt`))).text()
  return { text, rendered: seen.map(({ url }) => url) }
}
test("llms.txt leaves an excluded page out, wherever it's listed from", async () => {
  vi.stubEnv(ROUTES_ENV, JSON.stringify(['/', '/admin', '/payload-api', '/docs']))
  const own = await listed()
  expect(own.text).toContain('/docs')
  expect(own.text).not.toContain('/admin')
  expect(own.text).not.toContain('/payload-api')
  expect(own.rendered.some((url) => url.startsWith('/admin'))).toBe(false)
  // a section the app wrote names it too: still left out
  const written = await listed({
    sections: () => [{ title: 'All', pages: ['/docs', '/admin/users', '/payload-api/x'] }],
  })
  expect(written.text).toContain('/docs')
  expect(written.text).not.toContain('/admin')
  expect(written.text).not.toContain('/payload-api')
})

test('exclude wins over a literalMd route, an alias and a markdown.ts', async () => {
  vi.stubEnv(
    ROUTES_ENV,
    JSON.stringify(['/', '/x/[pkg]', '/package/[pkg]', '/admin/[[...segments]]']),
  )
  vi.stubEnv(LITERAL_ENV, JSON.stringify(['/x/:pkg']))
  vi.stubEnv(ALIASES_ENV, JSON.stringify([['/package/@:scope/:name', '/package/@:scope%2F:name']]))
  vi.stubEnv(EXCLUDE_ENV, JSON.stringify(['/x/:pkg', '/package/@:scope/:name', '/admin/:path*']))
  const run = vi.fn(() => '# markdown.ts')
  authored['/admin/[[...segments]]'] = async () => ({ default: run }) as never
  const handler = createMdHandler()
  // literalMd's readme.md: the page as asked, never the twin fallback
  await handler(new Request(`${site}/x/readme.md`))
  // an alias's public url, matched as it's asked for
  await handler(new Request(`${site}/package/@babel/core.md`))
  // a route with a markdown.ts: it never runs
  const admin = await handler(new Request(`${site}/admin/users.md`))
  expect(seen.map(({ url }) => url)).toEqual([
    '/x/readme.md',
    '/package/@babel/core.md',
    '/admin/users.md',
  ])
  expect(run).not.toHaveBeenCalled()
  expect(admin.headers.get('content-type')).toBe('text/html')
})

test('a file in public/ under an excluded source is served as it is, as without exclude', async () => {
  vi.stubEnv(PUBLIC_ENV, JSON.stringify(['/admin/logo.svg']))
  expect(hasTwin('/admin/logo.svg')).toBe(false)
  await createMdHandler()(
    new Request(`${site}/admin/logo.svg`, { headers: { accept: 'text/markdown' } }),
  )
  expect(seen.map(({ url }) => url)).toEqual(['/admin/logo.svg'])
})

// md()'s own config: what next gets
const headersOf = async (options: Parameters<typeof md>[0], app: Config = {}) => {
  vi.unstubAllEnvs()
  const config = md({ root: process.cwd(), ...options })(app)
  return {
    config,
    headers: (await config.headers!()) as {
      source: string
      headers: { key: string; value: string }[]
    }[],
  }
}

test('md() passes exclude to the handlers, and a page it wholly covers gets no Link rule', async () => {
  const { config } = await headersOf({ exclude: EXCLUDE })
  expect(JSON.parse(config.env![EXCLUDE_ENV]!)).toEqual(EXCLUDE)
  // unset: no env at all, so a next app without it builds as it did
  const none = await headersOf({})
  expect(EXCLUDE_ENV in none.config.env!).toBe(false)
})

test('a source next would reject throws when the config loads, as literalMd does', () => {
  expect(() => md({ root: process.cwd(), exclude: ['/admin/(unclosed'] })({})).toThrow(
    'Unbalanced pattern at 7 in /admin/(unclosed',
  )
})

const sources = (rules: { source: string; headers: { value: string }[] }[]) =>
  rules.map(
    ({ source, headers }) => `${source} ${headers.map(({ value }) => value || "''").join(' ')}`,
  )
test('Link rules: none for a wholly excluded page, a clearing rule last for a partly excluded one, none changed without exclude', async () => {
  const { mkdirSync, mkdtempSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const path = await import('node:path')
  const root = mkdtempSync(path.join(tmpdir(), 'md-exclude-'))
  for (const dir of ['', 'admin/[[...segments]]', 'docs/[slug]', 'blog/[...rest]']) {
    mkdirSync(path.join(root, 'app', dir), { recursive: true })
    writeFileSync(path.join(root, 'app', dir, 'page.tsx'), 'export default () => null\n')
  }
  const without = sources((await headersOf({ root })).headers)
  const excluded = sources(
    (await headersOf({ root, exclude: ['/admin/:path*', '/blog/drafts/:path*'] })).headers,
  )
  // the admin page's rules are gone; everything else is as it was, then the drafts take the Link back
  expect(without.some((rule) => rule.startsWith('/admin'))).toBe(true)
  expect(excluded).toEqual([
    ...without.filter((rule) => !rule.startsWith('/admin')),
    "/blog/drafts/:path* ''",
  ])
  // one url of a page's (a static one under its [slug]) is part of it, never all: the page keeps its rule
  expect(sources((await headersOf({ root, exclude: ['/docs/a'] })).headers)).toEqual([
    ...without,
    "/docs/a ''",
  ])
  // an exclude that covers none of a page changes nothing
  expect(sources((await headersOf({ root, exclude: ['/nowhere/:path*'] })).headers)).toEqual(
    without,
  )
})

test("on an excluded url the app's own Link stays, withAffordances' among them, minus md's", async () => {
  const { mkdirSync, mkdtempSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const path = await import('node:path')
  const root = mkdtempSync(path.join(tmpdir(), 'md-exclude-graph-'))
  for (const dir of ['', 'admin/[[...segments]]', 'blog/[...rest]']) {
    mkdirSync(path.join(root, 'app', dir), { recursive: true })
    writeFileSync(path.join(root, 'app', dir, 'page.tsx'), 'export default () => null\n')
  }
  const graph = '<?affordances=1>; rel="affordances"'
  // what withAffordances puts in next.config before md() runs: a Link on each route with a graph
  const app: Config = {
    headers: () => [
      { source: '/admin/:segments*', headers: [{ key: 'Link', value: graph }] },
      { source: '/blog/:rest+', headers: [{ key: 'Link', value: graph }] },
    ],
  }
  const rules = sources(
    (await headersOf({ root, exclude: ['/admin/:path*', '/blog/drafts/:path*'] }, app)).headers,
  )
  // wholly covered: the graph's rule as the app wrote it, with nothing of md's in it
  expect(rules).toContain(`/admin/:segments* ${graph}`)
  expect(rules.some((rule) => rule.startsWith('/admin') && rule.includes('.md'))).toBe(false)
  // the rest of the blog: the graph's and md's together, as without exclude
  expect(
    rules.some(
      (rule) => rule.startsWith('/blog/:rest') && rule.includes(graph) && rule.includes('.md'),
    ),
  ).toBe(true)
  // partly covered: the drafts get the graph's Link back last, without md's
  expect(rules.at(-1)).toBe(`/blog/drafts/:path* ${graph}`)

  // a rule of the app's that covers only part of the excluded urls can't be kept on just those: none, and md says so
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const narrow: Config = {
    headers: () => [{ source: '/blog/drafts/one', headers: [{ key: 'Link', value: '<own>' }] }],
  }
  const cleared = sources(
    (await headersOf({ root, exclude: ['/blog/drafts/:path*'] }, narrow)).headers,
  )
  expect(cleared.at(-1)).toBe("/blog/drafts/:path* ''")
  expect(
    warn.mock.calls.some(([m]: unknown[]) =>
      String(m).includes("takes in only part of next.config's Link rule"),
    ),
  ).toBe(true)
  warn.mockRestore()
})
