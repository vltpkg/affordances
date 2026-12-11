// @affordances/md/sveltekit: md on SvelteKit. md()'s vite plugin (@affordances/md/sveltekit/vite) gives the app's server
// md's options; mdHandle, first in hooks.server.ts's sequence(), answers a page's markdown at the page's own url (/x.md,
// or /x asked for with Accept: text/markdown), gives its html the Link, and puts a <link rel="alternate"> in its head.
// a page renders in process through event.fetch, which runs the whole handle sequence again, so a gate in a handle,
// a load's redirect() or error() holds for its markdown too. a prerendered page's twin is written at build: kit's
// crawler follows the <link> to it, and this handle answers
import { building } from '$app/env'
import { prerendered, routes as kitRoutes } from '$app/manifest'
import { build } from 'virtual:affordances-md/sveltekit'
import {
  createLlmsFullHandler as serverLlmsFullHandler,
  createLlmsTxtHandler as serverLlmsTxtHandler,
  createMdHandler,
  type LlmsFullOptions,
  type LlmsTxtOptions,
  type MdAdapter,
  type MdHandlerOptions,
  type OutputReader,
  plainReader,
} from '../server/handler.ts'
import { hasTwin, linkFor, type MdRoutes, negotiate, pageRoute } from '../server/rules.ts'
import { mdPath } from '../path.ts'
import { appRoutes } from './routes.ts'

let routes: MdRoutes | undefined
const mdRoutes = () => {
  routes ??= {
    ...appRoutes(kitRoutes),
    public: build.public,
    literal: build.literal,
    aliases: build.aliases,
    exclude: build.exclude,
  }
  return routes
}
// kit lists them without the leading slash (pages/about), and with their __data.json and twins
const asPath = (path: string) => `/${path}`.replace(/\/+/g, '/').replace(/(.)\/$/, '$1')
let paths: Set<string> | undefined
const isPrerendered = (pathname: string) => {
  paths ??= new Set(prerendered.map(({ path }) => asPath(path)))
  return paths.has(asPath(pathname))
}

// kit's own requests (its client's /_app files and remote functions) are never a page
export const sveltekitReader: OutputReader = {
  ...plainReader,
  name: 'SvelteKit',
  passthrough: (request) => new URL(request.url).pathname.startsWith('/_app/'),
}

// the parts of kit's RequestEvent md uses
type Event = { request: Request; url: URL; fetch: typeof fetch }
// generic over kit's own RequestEvent, so kit's resolve, which takes the whole event, fits
type Resolve<E extends Event> = (
  event: E,
  options?: { transformPageChunk?: (input: { html: string; done: boolean }) => string | undefined },
) => Response | Promise<Response>

// a page's response, through event.fetch: in process for a page kit renders on demand, and, while the build prerenders,
// for a prerendered page too. kit answers a path no route matches, or a prerendered one once built, over the network
// instead, so md never asks it for either: a url with no page is a 404 here, and so is a prerendered page after the
// build, whose twin is the file the build wrote
const renderVia =
  (event: Event, options: MdHandlerOptions): MdAdapter['render'] =>
  async (url, init) => {
    // a twin's url (llms.txt asks for each page's) has no route of kit's: md answers it here, in process
    const request = new Request(url, init)
    if (negotiate(mdRoutes(), request, sveltekitReader.passthrough) !== undefined)
      return createMdHandler({ ...options, ...adapter(event, options) })(request)
    const found = pageRoute(mdRoutes(), url.pathname, { strict: false })
    if (!found || found.handler || (!building && isPrerendered(url.pathname)))
      return new Response('Not Found', { status: 404, headers: { 'content-type': 'text/plain' } })
    return event.fetch(url, init)
  }
const adapter = (event: Event, options: MdHandlerOptions = {}): MdAdapter => ({
  routes: mdRoutes,
  reader: sveltekitReader,
  render: renderVia(event, options),
})

// the <link> a page's head gets: a prerendered page's is what kit's crawler follows to write its twin
const alternate = (pathname: string) =>
  `<link rel="alternate" type="text/markdown" href="${mdPath(pathname)}">`

// hooks.server.ts: export const handle = sequence(mdHandle(), yourHandle). first, so a handle of yours that reads
// params never sees a twin's url (/blog/post.md is /blog/[slug] with slug "post.md" to kit)
export const mdHandle =
  (options: MdHandlerOptions = {}) =>
  async <E extends Event>({ event, resolve }: { event: E; resolve: Resolve<E> }) => {
    if (negotiate(mdRoutes(), event.request, sveltekitReader.passthrough) !== undefined)
      return createMdHandler({ ...options, ...adapter(event, options) })(event.request)
    const twinned = build.link && hasTwin(mdRoutes(), event.url.pathname)
    let added = false
    const response = await resolve(event, {
      transformPageChunk: ({ html }) => {
        if (!twinned || added || !html.includes('</head>')) return html
        added = true
        return html.replace('</head>', `${alternate(event.url.pathname)}</head>`)
      },
    })
    if (!twinned || !/^text\/html/i.test(response.headers.get('content-type') ?? ''))
      return response
    const link = linkFor(mdRoutes(), new URL(event.request.url))
    if (!link) return response
    // kit's responses can have immutable headers: the same body under headers of our own
    const headers = new Headers(response.headers)
    headers.append('link', link)
    if (!/(^|,)\s*accept\s*(,|$)/i.test(headers.get('vary') ?? '')) headers.append('vary', 'Accept')
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    })
  }

// a +server.ts's GET: export const GET = createLlmsTxtHandler({ … }). on demand, each page kit renders on demand comes
// with its text, and a prerendered one is linked without it (after the build it's a file kit serves over the network).
// prerendered (export const prerender = true, with kit's prerender.origin set for its links), it's the other way round
export const createLlmsTxtHandler =
  (options: LlmsTxtOptions = {}) =>
  (event: Event) =>
    serverLlmsTxtHandler({ ...options, ...adapter(event), index: () => false })(event.request)
export const createLlmsFullHandler =
  (options: LlmsFullOptions = {}) =>
  (event: Event) =>
    serverLlmsFullHandler({ ...options, ...adapter(event), index: () => false })(event.request)

export {
  type LlmsCache,
  type LlmsFetchOptions,
  type LlmsFullOptions,
  type LlmsFullPage,
  type LlmsLink,
  type LlmsSection,
  type LlmsTxtOptions,
  type MdHandlerOptions,
  type Pages,
  PARTIAL_HEADER,
  type Uncached,
  UNCACHED_HEADER,
} from '../server/handler.ts'
export { mdPath } from '../path.ts'
