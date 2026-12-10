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

type Fetch<Rest extends unknown[]> = (
  request: Request,
  ...rest: Rest
) => Response | Promise<Response>

// the app's fetch with md, as withMd last wrapped it: llms.txt's handlers render through it
let app: ((request: Request) => Promise<Response>) | undefined
let unwrapped = false
const adapter = (render: (request: Request) => Promise<Response>): MdAdapter => ({
  routes,
  reader: tanstackReader,
  render: (url, init) => render(new Request(url, init)),
})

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
      return serverMdHandler({ ...options, ...adapter(render) })(request)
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
const loading = (handler: (request: Request) => Promise<Response>) => async (request: Request) => {
  await load()
  return handler(request)
}
export const createLlmsTxtHandler = (options: LlmsTxtOptions = {}) =>
  loading(serverLlmsTxtHandler({ ...options, ...adapter(render) }))
export const createLlmsFullHandler = (options: LlmsFullOptions = {}) =>
  loading(serverLlmsFullHandler({ ...options, ...adapter(render) }))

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
