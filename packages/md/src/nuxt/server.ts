// @affordances/md/nuxt/server: md on Nuxt, in the app's server. the module (@affordances/md/nuxt) adds this file's
// middleware and plugin to nitro itself; an app imports only the llms handlers, for server/routes/llms.txt.ts. a page
// renders in process through nitro's localFetch, which runs the whole app (its route rules, its server middleware, the
// static files and nuxt's renderer), so a page gated in server middleware is gated for its markdown too, with no
// token or self-fetch. localFetch forwards nothing of the caller's on its own: the credentials a twin's page gets are
// the ones md's handler passes, and llms-full.txt renders the public site
import { build } from '#affordances-md/nuxt'
import { useRuntimeConfig } from 'nitropack/runtime'
import {
  createLlmsFullHandler as serverLlmsFullHandler,
  createLlmsTxtHandler as serverLlmsTxtHandler,
  createMdHandler,
  type LlmsFullOptions,
  type LlmsTxtOptions,
  type MdHandlerOptions,
  type OutputReader,
  plainReader,
} from '../server/handler.ts'
import { hasTwin, linkFor, type MdRoutes, negotiate } from '../server/rules.ts'
import { mdPath, onOrigin } from '../path.ts'

export const routes = (): MdRoutes => ({
  pages: build.pages,
  handlers: build.handlers,
  public: build.public,
  literal: build.literal,
  aliases: build.aliases,
  exclude: build.exclude,
})

// the origin a prerendered twin is written at when the module has no site: reserved, so nothing on a page names it,
// and taken out of the twin afterwards
const NO_ORIGIN = 'https://no-origin.invalid'

// nuxt's own requests (its client's /_nuxt/ files, error page, islands and payloads) are never a page
const internal = /^\/(?:_nuxt\/|__nuxt|_payload\.json$)|\/_payload\.json$/
export const nuxtReader: OutputReader = {
  ...plainReader,
  name: 'Nuxt',
  passthrough: (request) => internal.test(new URL(request.url).pathname),
}

// the slice of h3's event md reads, so the package needs no h3 or nitro of its own to type it
export type H3Event = {
  method: string
  path: string
  headers: Headers
  web?: { request?: Request }
  node?: { req?: { socket?: { encrypted?: boolean } } }
}
// the site's own origin, where the app configured one: md's site, AFFORDANCES_ORIGIN (as the server runs), then
// runtimeConfig.public.siteUrl (NUXT_PUBLIC_SITE_URL), the key @affordances/nuxt's origin reads too
const configured = () => {
  if (build.site) return new URL(build.site).origin
  const env = process.env.AFFORDANCES_ORIGIN
  if (env) return new URL(env).origin
  const siteUrl = useRuntimeConfig().public?.siteUrl
  return typeof siteUrl === 'string' && siteUrl ? new URL(siteUrl).origin : undefined
}
// a request url something besides its Host made: cloudflare's workers route only the site's own hostnames to it, and
// nuxt dev's vite refuses a Host that isn't the server's own
const hostRouted = () =>
  (globalThis as { navigator?: { userAgent?: string } }).navigator?.userAgent ===
  'Cloudflare-Workers'
let warned = false
// the event's request, as h3's toWebRequest makes it, on the origin md's links name. the method and headers are all md
// reads: it answers GET and HEAD, which have no body. nitro builds a node request's url from its Host header, which md
// never links from: the configured origin first; else the request's own url where the platform or nuxt dev made it;
// else an origin md takes out of its answer, which then links relative to the site. a request nitro makes to prerender a
// page is for md's site, else the same reserved origin (the prerender's is localhost, which names no site)
export const requestOf = (event: H3Event) => {
  const at = (origin: string) =>
    new Request(onOrigin(origin, event.path), { method: event.method, headers: event.headers })
  if (event.headers.has('x-nitro-prerender')) return at(build.site ?? NO_ORIGIN)
  const own = configured()
  if (own) return at(own)
  if (event.web?.request && hostRouted()) return event.web.request
  if (import.meta.dev ?? process.env.NODE_ENV === 'development') {
    const protocol = event.node?.req?.socket?.encrypted ? 'https' : 'http'
    return at(`${protocol}://${event.headers.get('host') ?? 'localhost'}`)
  }
  if (!warned) {
    warned = true
    console.warn(
      "[@affordances/md] markdown links relative to the site, since its url is only the Host each request names: give md's module the site's url ({ site: 'https://shop.example' }), or set AFFORDANCES_ORIGIN or NUXT_PUBLIC_SITE_URL.",
    )
  }
  return at(NO_ORIGIN)
}

// h3 runs a function as an event handler when it's marked as one, as its defineEventHandler marks it
export const asHandler = <F extends (event: H3Event) => unknown>(handler: F) =>
  Object.assign(handler, { __is_handler__: true as const })

// nitro's in-process fetch for a path on the app (nitroApp.localFetch), which md renders pages through
export type LocalFetch = (path: string, init?: RequestInit) => Promise<Response>
let localFetch: LocalFetch | undefined
// md's nitro plugin hands over nitroApp.localFetch when the server starts
export const useLocalFetch = (fetch: LocalFetch) => {
  localFetch = fetch
}
let twins: ((request: Request) => Promise<Response>) | undefined
// a page in process: localFetch runs the app for a path, and goes over the network for anything else, so md only ever
// gives it the url's path. a twin's url (llms.txt asks for each page's) md answers itself, at the url it was asked
// for: through localFetch it would be a request nitro makes, for http://localhost, and its links would name that
const render = async (url: URL, init: RequestInit): Promise<Response> => {
  if (!localFetch) throw new Error("@affordances/md: md's nitro plugin hasn't run")
  const request = new Request(url, init)
  if (negotiate(routes(), request, nuxtReader.passthrough) !== undefined) {
    twins ??= createMdHandler({ routes, reader: nuxtReader, render })
    return twins(request)
  }
  return localFetch(url.pathname + url.search, init)
}

let handler: ((request: Request) => Promise<Response>) | undefined
// the middleware the module adds: a page's markdown at the page's own url (/x.md, or /x asked for with Accept:
// text/markdown), and nothing for any other request, which goes on to the app
// a file's text without an origin: its links relative to the site, and llms.txt's heading, which names the host when
// given no title, naming none
const relative = (text: string, origin: string) =>
  text
    .split(`${origin}/`)
    .join('/')
    .replace(
      new RegExp(`^# ${new URL(origin).host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm'),
      '# This site',
    )
export const mdMiddleware = (options: MdHandlerOptions = {}) =>
  asHandler(async (event: H3Event) => {
    // asked without the Host-built origin: whether it's md's at all doesn't depend on it
    const asked = new Request(onOrigin('http://path', event.path), {
      method: event.method,
      headers: event.headers,
    })
    if (negotiate(routes(), asked, nuxtReader.passthrough) === undefined) return undefined
    const request = requestOf(event)
    handler ??= createMdHandler({ ...options, routes, reader: nuxtReader, render })
    return relativeIf(request, await handler(request))
  })

// an answer md made on its reserved origin (a site with no url): its links relative to the site, its canonical Link too
const relativeIf = async (request: Request, answer: Response) => {
  if (!request.url.startsWith(NO_ORIGIN)) return answer
  const headers = new Headers(answer.headers)
  headers.delete('content-length')
  const canonical = headers.get('link')
  if (canonical) headers.set('link', canonical.split(`${NO_ORIGIN}/`).join('/'))
  const text = relative(await answer.text(), NO_ORIGIN)
  return new Response(text, { status: answer.status, statusText: answer.statusText, headers })
}

// nuxt's render:response, as much of it as md reads and changes
export type Rendered = { body?: unknown; headers?: Record<string, string> }
// a page's html gets its Link, Vary: Accept, and a <link rel="alternate"> in its head; a prerendered page gets the
// <link> as it's written, and its Link from the route rule the module gives it
export const withTwin = (rendered: Rendered, event: H3Event) => {
  if (!build.link) return
  const headers = (rendered.headers ??= {})
  const type = Object.entries(headers).find(([name]) => name.toLowerCase() === 'content-type')
  if (type && !/^text\/html/i.test(type[1])) return
  const url = new URL(requestOf(event).url)
  if (!hasTwin(routes(), url.pathname)) return
  const link = linkFor(routes(), url)
  if (link) {
    headers.link = headers.link ? `${headers.link}, ${link}` : link
    if (!/(^|,)\s*accept\s*(,|$)/i.test(headers.vary ?? ''))
      headers.vary = headers.vary ? `${headers.vary}, Accept` : 'Accept'
  }
  const tag = `<link rel="alternate" type="text/markdown" href="${mdPath(url.pathname)}">`
  if (typeof rendered.body === 'string' && !rendered.body.includes(tag))
    rendered.body = rendered.body.replace('</head>', `${tag}</head>`)
}

// server/routes/llms.txt.ts: export default createLlmsTxtHandler({ … }). each page renders in process with its text;
// a prerendered one too, as the static file nitro serves for it
export const createLlmsTxtHandler = (options: LlmsTxtOptions = {}) =>
  asHandler(async (event: H3Event) => {
    const request = requestOf(event)
    return relativeIf(
      request,
      await serverLlmsTxtHandler({
        ...options,
        routes,
        reader: nuxtReader,
        render,
        index: () => false,
      })(request),
    )
  })
// server/routes/llms-full.txt.ts: export default createLlmsFullHandler({ … })
export const createLlmsFullHandler = (options: LlmsFullOptions = {}) =>
  asHandler(async (event: H3Event) => {
    const request = requestOf(event)
    return relativeIf(
      request,
      await serverLlmsFullHandler({
        ...options,
        routes,
        reader: nuxtReader,
        render,
        index: () => false,
      })(request),
    )
  })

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
