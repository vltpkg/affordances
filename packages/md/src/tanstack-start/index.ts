// @affordances/md/tanstack-start: md on TanStack Start. md()'s vite plugin (@affordances/md/tanstack-start/vite) finds
// the app's routes; withMd wraps the server entry's fetch, answering a page's markdown at the page's own url (/x.md,
// or /x asked for with Accept: text/markdown) and giving each page its Link. pages render in process, through the
// app's own fetch, so its request middleware, beforeLoad and loaders run for a twin as they do for the page: a page
// gated there is gated for its markdown too, with no token or self-fetch
import {
  createLlmsFullHandler as serverLlmsFullHandler,
  createLlmsTxtHandler as serverLlmsTxtHandler,
  createMdHandler as serverMdHandler,
  type LlmsFullOptions,
  type LlmsTxtOptions,
  type MdAdapter,
  type MdHandlerOptions,
  type OutputReader,
  plainReader,
} from '../server/handler.ts'
import { linkFor, type MdRoutes, negotiate } from '../server/rules.ts'
import { type RouteNode, treeRoutes } from './routes.ts'
import { onOrigin } from '../path.ts'

// the route tree and md()'s options, imported on the first request: the tree imports the app's routes, and its
// llms.txt route imports this module, so a static import would run that route before this module had its handlers
type BuildModule = typeof import('virtual:affordances-md/tanstack-start')
let loaded: BuildModule | undefined
const load = async () => {
  loaded ??= await import('virtual:affordances-md/tanstack-start')
  return loaded
}

// the build's routes, read once per route tree: vite dev gives the app a new one when a route file changes
const built = new WeakMap<RouteNode, MdRoutes>()
const routes = () => {
  const { routeTree, build } = loaded!
  let found = built.get(routeTree)
  if (!found) {
    const { pages, handlers } = treeRoutes(routeTree)
    found = {
      pages,
      handlers,
      public: build.public,
      literal: build.literal,
      aliases: build.aliases,
      exclude: build.exclude,
    }
    built.set(routeTree, found)
  }
  return found
}

// start's own server function calls (/_serverFn/…, or the app's serverFns.base), which are never a page
const serverFns = () => process.env.TSS_SERVER_FN_BASE || '/_serverFn'
// start streams react's html and nothing of its own: the html as it came
export const tanstackReader: OutputReader = {
  ...plainReader,
  name: 'TanStack Start',
  passthrough: (request) => new URL(request.url).pathname.startsWith(serverFns()),
}

// the server entry's fetch, as createServerEntry takes it: the request, and what the platform passes beside it
export type Fetch<Rest extends unknown[]> = (
  request: Request,
  ...rest: Rest
) => Response | Promise<Response>

// the app's fetch with md, as withMd last wrapped it: llms.txt's handlers render through it
let app: ((request: Request) => Promise<Response>) | undefined
let unwrapped = false
// pages render at the request's own origin, whatever origin md's links name (see served)
const adapter = (render: (request: Request) => Promise<Response>, origin: string): MdAdapter => ({
  routes,
  reader: tanstackReader,
  render: (url, init) => render(new Request(onOrigin(origin, url.pathname + url.search), init)),
})

// the origin md's links name: md({ site }), then AFFORDANCES_ORIGIN; else the request's own (undefined) where
// something besides its Host made it, a platform that routes only the site's own hostnames to the app (cloudflare's
// workers) or vite dev (its allowedHosts check); else none, and the links are relative to the site
const NO_ORIGIN = 'https://no-origin.invalid'
const hostRouted = () =>
  (globalThis as { navigator?: { userAgent?: string } }).navigator?.userAgent ===
  'Cloudflare-Workers'
const linkOrigin = () => {
  const { build } = loaded!
  if (build.site) return build.site
  const env = process.env.AFFORDANCES_ORIGIN
  if (env) return new URL(env).origin
  return build.dev || hostRouted() ? undefined : NO_ORIGIN
}
let warned = false
// a text without an origin: its links relative to the site, and llms.txt's heading, which names the host when given
// no title, naming none
const relative = (text: string) =>
  text
    .split(`${NO_ORIGIN}/`)
    .join('/')
    .replace(
      new RegExp(`^# ${new URL(NO_ORIGIN).host.replaceAll('.', '\\.')}$`, 'm'),
      '# This site',
    )
// md's answer, with its links on linkOrigin(), never one a request's Host decided
const served = async (
  request: Request,
  answer: (request: Request, origin: string) => Promise<Response>,
) => {
  const url = new URL(request.url)
  const own = linkOrigin()
  if (!own) return answer(request, url.origin)
  const response = await answer(
    new Request(onOrigin(own, url.pathname + url.search), request),
    url.origin,
  )
  if (own !== NO_ORIGIN) return response
  if (!warned) {
    warned = true
    console.warn(
      "[@affordances/md] markdown links relative to the site, since its url is only the Host each request names: set md({ site: 'https://shop.example' }) in vite.config.ts, or AFFORDANCES_ORIGIN, to name it.",
    )
  }
  if (!/^text\/(markdown|plain)/i.test(response.headers.get('content-type') ?? '')) return response
  const headers = new Headers(response.headers)
  headers.delete('content-length')
  // its canonical Link too, the page's own url
  const canonical = headers.get('link')
  if (canonical) headers.set('link', relative(canonical))
  return new Response(relative(await response.text()), {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

// a page's html with its Link to its twin, and Vary: Accept, since its url answers markdown too
const withLink = (request: Request, response: Response) => {
  if (!/^text\/html/i.test(response.headers.get('content-type') ?? '')) return response
  const link = linkFor(routes(), new URL(request.url))
  if (!link) return response
  // a response start made can have immutable headers (a redirect's): the same body under headers of our own
  const headers = new Headers(response.headers)
  headers.append('link', link)
  if (!/(^|,)\s*accept\s*(,|$)/i.test(headers.get('vary') ?? '')) headers.append('vary', 'Accept')
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

// src/server.ts: export default createServerEntry({ fetch: withMd(handler.fetch) }). the options are the handler's
// (timeout, maxBytes, headers, append, linkTwins)
export const withMd = <Rest extends unknown[]>(
  fetch: Fetch<Rest>,
  options: MdHandlerOptions = {},
): ((request: Request, ...rest: Rest) => Promise<Response>) => {
  const wrapped = async (request: Request, ...rest: Rest): Promise<Response> => {
    const { build } = await load()
    if (negotiate(routes(), request, tanstackReader.passthrough) !== undefined) {
      // the page renders as a request of the app's own, with what its server passed this one (a platform's context)
      const render = (inner: Request) => wrapped(inner, ...rest)
      return served(request, (linked, origin) =>
        serverMdHandler({ ...options, ...adapter(render, origin) })(linked),
      )
    }
    const response = await fetch(request, ...rest)
    return build.link ? withLink(request, response) : response
  }
  // llms.txt's handler has only its request: its renders go without the rest
  app = wrapped as unknown as (request: Request) => Promise<Response>
  return wrapped
}

// llms.txt's pages, rendered through the app's fetch withMd wrapped; without it, over the network, said once
const render = (request: Request) => {
  if (app) return app(request)
  if (!unwrapped)
    console.error(
      "[affordances-md] llms.txt renders its pages through withMd, and src/server.ts doesn't use it, so they're fetched over the network and get no markdown. Wrap its fetch: createServerEntry({ fetch: withMd(handler.fetch) }).",
    )
  unwrapped = true
  return fetch(request)
}

// a server route's GET: createFileRoute('/llms.txt')({ server: { handlers: { GET: ({ request }) => llmsTxt(request) } } })
const loading =
  (handler: (origin: string) => (request: Request) => Promise<Response>) =>
  async (request: Request) => {
    await load()
    return served(request, (linked, origin) => handler(origin)(linked))
  }
// each request's handler renders at that request's origin. one is made here too, so an option md refuses throws when
// the route's module loads, not on its first request
export const createLlmsTxtHandler = (options: LlmsTxtOptions = {}) => {
  const of = (origin: string) => serverLlmsTxtHandler({ ...options, ...adapter(render, origin) })
  of(NO_ORIGIN)
  return loading(of)
}
export const createLlmsFullHandler = (options: LlmsFullOptions = {}) => {
  const of = (origin: string) => serverLlmsFullHandler({ ...options, ...adapter(render, origin) })
  of(NO_ORIGIN)
  return loading(of)
}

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
