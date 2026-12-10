import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import {
  createLlmsTxtHandler,
  createMdHandler,
  linkFor,
  type MdRoutes,
  negotiate,
  plainReader,
  renderMarkdownRoutes,
  renderToFile,
} from '../src/server/index.ts'

const routes: MdRoutes = {
  pages: ['/', '/about', '/blog/[slug]', '/gated'],
  handlers: ['/llms.txt'],
  public: ['/robots.txt'],
  literal: [],
  aliases: [],
}

const page = (title: string, body: string) =>
  `<!doctype html><html><head><title>${title}</title></head><body><main><h1>${title}</h1><p>${body}</p><a href="/about">About</a></main></body></html>`

// an app rendered in process, as an adapter's render would: its own gate (a cookie for /gated) runs on every
// request, the handler's own render included
const app = (seen: Request[] = []) => ({
  routes: () => routes,
  render: async (url: URL, init: RequestInit) => {
    const request = new Request(url, init)
    seen.push(request)
    if (url.pathname === '/gated' && !request.headers.get('cookie')?.includes('signed=1'))
      return new Response('<!doctype html><html><body><h1>Sign in</h1></body></html>', {
        status: 401,
        headers: { 'content-type': 'text/html' },
      })
    const known: Record<string, string> = {
      '/': page('Home', 'Welcome.'),
      '/about': page('About', 'About us.'),
      '/gated': page('Members', 'For members.'),
    }
    const html = known[url.pathname]
    return html
      ? new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
      : new Response('<!doctype html><html><body><h1>Not here</h1></body></html>', {
          status: 404,
          headers: { 'content-type': 'text/html' },
        })
  },
})

test("a twin renders through the adapter's render, never fetch, and keeps the page's status and gate", async () => {
  const seen: Request[] = []
  const handler = createMdHandler(app(seen))
  const about = await handler(new Request('https://site.test/about.md'))
  expect(about.status).toBe(200)
  expect(about.headers.get('content-type')).toBe('text/markdown; charset=utf-8')
  expect(about.headers.get('vary')).toBe('Accept')
  const markdown = await about.text()
  expect(markdown).toContain('# About')
  expect(markdown).toContain('About us.')
  // a link to one of the app's pages points at its twin
  expect(markdown).toContain('(https://site.test/about.md)')
  // the render asked for html, marked as the handler's own
  expect(seen[0]!.headers.get('accept')).toBe('text/html')
  expect(seen[0]!.headers.get('x-affordances-md-render')).toBe('1')

  // the app's gate holds for the markdown: without the cookie its status, with it the page
  expect((await handler(new Request('https://site.test/gated.md'))).status).toBe(401)
  const member = await handler(
    new Request('https://site.test/gated.md', { headers: { cookie: 'signed=1' } }),
  )
  expect(member.status).toBe(200)
  expect(await member.text()).toContain('For members.')
  expect(member.headers.get('cache-control')).toBe('private, no-store')
  expect((await handler(new Request('https://site.test/nowhere.md'))).status).toBe(404)
})

test('a page url asked for with Accept is negotiated markdown, never public', async () => {
  const handler = createMdHandler(app())
  const response = await handler(
    new Request('https://site.test/about', { headers: { accept: 'text/markdown' } }),
  )
  expect(response.status).toBe(200)
  expect(response.headers.get('x-affordances-md-uncached')).toBe('negotiated')
})

test('without a token, every adopt header is refused', async () => {
  const handler = createMdHandler(app())
  const forged = await handler(
    new Request('https://site.test/about.md', {
      headers: { 'x-affordances-md-adopt': 'guess;200;/about' },
    }),
  )
  expect(forged.status).toBe(500)
  // with one, only that token's
  const tokened = createMdHandler({ ...app(), token: () => 'build-token' })
  expect(
    (
      await tokened(
        new Request('https://site.test/about.md', {
          headers: { 'x-affordances-md-adopt': 'guess;200;/about' },
        }),
      )
    ).status,
  ).toBe(500)
  const adopted = await tokened(
    new Request('https://site.test/flagged.md', {
      headers: { 'x-affordances-md-adopt': 'build-token;404;/about' },
    }),
  )
  expect(adopted.status).toBe(404)
  expect(await adopted.text()).toContain('About us.')
})

test("the reader's own requests pass through, and its internal headers never go out", async () => {
  const handler = createMdHandler({
    ...app(),
    render: async () =>
      new Response('payload', { headers: { 'content-type': 'text/x-own', 'x-own-internal': '1' } }),
    reader: {
      ...plainReader,
      passthrough: (request) => request.headers.has('x-own-payload'),
      internal: (name) => name.startsWith('x-own-'),
    },
  })
  const passed = await handler(
    new Request('https://site.test/about', {
      headers: { accept: 'text/markdown', 'x-own-payload': '1' },
    }),
  )
  expect(await passed.text()).toBe('payload')
  expect(passed.headers.has('x-own-internal')).toBe(false)
})

test("markdown.ts comes from the adapter's module, matched against the app's routes", async () => {
  const handler = createMdHandler({
    ...app(),
    markdownRoutes: async () => ({
      '/blog/[slug]': async () => ({
        default: ({ params }: { params: { slug: string } }) => `# Post ${params.slug}`,
      }),
    }),
  })
  const response = await handler(new Request('https://site.test/blog/hello.md'))
  expect(response.status).toBe(200)
  expect(await response.text()).toContain('# Post hello')
})

test("llms.txt lists the app's pages, each rendered through the app's own markdown answer", async () => {
  // the app as its adapter's middleware makes it: a markdown request goes to the md handler, the rest to the page
  const pages = app()
  const md = createMdHandler(pages)
  const render = (url: URL, init: RequestInit) => {
    const request = new Request(url, init)
    return negotiate(routes, request) === undefined ? pages.render(url, init) : md(request)
  }
  const handler = createLlmsTxtHandler({ ...pages, render, index: () => false, title: 'Site' })
  const text = await (await handler(new Request('https://site.test/llms.txt'))).text()
  expect(text).toContain('# Site')
  expect(text).toContain('[About](https://site.test/about.md)')
  expect(text).toContain('[Home](https://site.test/index.md)')
  // the gated page answered its gate's 401 to the public render: still linked, by its path, as llms.txt links any page
  // it couldn't render
  expect(text).toContain('[/gated](https://site.test/gated.md)')
})

test('negotiate finds the page a markdown request is for, as next’s rewrites do', () => {
  const ask = (url: string, headers: Record<string, string> = {}) =>
    negotiate(routes, new Request(url, { headers }))
  expect(ask('https://site.test/about.md')).toBe('/about')
  expect(ask('https://site.test/index.md')).toBe('/')
  expect(ask('https://site.test/about', { accept: 'text/markdown' })).toBe('/about')
  expect(ask('https://site.test/', { accept: 'text/markdown' })).toBe('/')
  expect(ask('https://site.test/about')).toBeUndefined()
  expect(ask('https://site.test/api/cart', { accept: 'text/markdown' })).toBeUndefined()
  // the handler's own render, and a request the framework's reader passes through
  expect(ask('https://site.test/about.md', { 'x-affordances-md-render': '1' })).toBeUndefined()
  expect(
    negotiate(
      routes,
      new Request('https://site.test/about', { headers: { accept: 'text/markdown', rsc: '1' } }),
      (request) => request.headers.has('rsc'),
    ),
  ).toBeUndefined()
})

const link = (url: string) => linkFor(routes, new URL(url))
test('linkFor gives a page its twin, and nothing else one', () => {
  expect(link('https://site.test/about')).toBe('</about.md>; rel="alternate"; type="text/markdown"')
  expect(link('https://site.test/')).toBe('</index.md>; rel="alternate"; type="text/markdown"')
  expect(link('https://site.test/blog/a%20b')).toBe(
    '</blog/a%20b.md>; rel="alternate"; type="text/markdown"',
  )
  expect(link('https://site.test/about.md')).toBeUndefined()
  expect(link('https://site.test/api/cart')).toBeUndefined()
  expect(link('https://site.test/robots.txt')).toBeUndefined()
  expect(link('https://site.test/llms.txt')).toBeUndefined()
  expect(link('https://site.test/nowhere/at/all')).toBeUndefined()
})

test("renderToFile gives a prerendered page's twin, and none for a page that can't be one", () => {
  const markdown = renderToFile(page('About', 'About us.'), {
    url: 'https://site.test/about',
    routes,
  })
  expect(markdown).toContain('# About')
  expect(markdown).toContain('url: "https://site.test/about"')
  expect(markdown).toContain('(https://site.test/about.md)')
  expect(
    renderToFile(page('About', 'About us.'), {
      url: 'https://site.test/about',
      routes,
      linkTwins: false,
    }),
  ).toContain('(https://site.test/about)')
})

test('renderToFile matches the twin the handler serves for the same html', async () => {
  const handler = createMdHandler(app())
  const served = await (await handler(new Request('https://site.test/about.md'))).text()
  expect(renderToFile(page('About', 'About us.'), { url: 'https://site.test/about', routes })).toBe(
    served,
  )
})

test('the generated markdown.ts module names its own types and specifiers', () => {
  const code = renderMarkdownRoutes({
    files: [{ route: '/blog/[slug]', specifier: '../src/pages/blog/-markdown' }],
    source: 'src/pages/**/-markdown.ts',
    types: '@affordances/md/server',
  })
  expect(code).toContain('// generated by @affordances/md from src/pages/**/-markdown.ts')
  expect(code).toContain("from '@affordances/md/server'")
  expect(code).toContain('import("../src/pages/blog/-markdown")')
})

// md/server is for every framework: nothing it loads, all the way down, is next's
test("md/server's entry imports nothing of next's", () => {
  const visited = new Set<string>()
  const packages: string[] = []
  const walk = (file: URL) => {
    if (visited.has(file.href)) return
    visited.add(file.href)
    for (const [, spec] of readFileSync(file, 'utf8').matchAll(
      /^\s*(?:import|export)\b(?:[^'"=]*?\bfrom\s+|\s+)'([^']+)'/gm,
    ))
      if (spec!.startsWith('.')) walk(new URL(spec!, file))
      else packages.push(spec!)
  }
  walk(new URL('../src/server/index.ts', import.meta.url))
  const files = [...visited].map((href) => href.replace(/^.*\/src\//, ''))
  expect(files.filter((file) => file.startsWith('next/'))).toEqual([])
  expect(packages.filter((spec) => /^next(\/|$)|^@affordances\/md\/routes$/.test(spec))).toEqual([])
})
