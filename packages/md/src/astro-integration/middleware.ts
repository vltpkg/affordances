// @affordances/md/astro/middleware: the middleware md()'s integration adds (order 'pre'), never imported by an app. on
// an on-demand page it answers the page's markdown at the page's own url (/x.md, or /x asked for with Accept:
// text/markdown) and gives the page's html its Link. the page renders in process, through astro's own pipeline, so
// the app's middleware gates its markdown as it gates the page, with no token or self-fetch. a prerendered page never
// reaches it in production: its twin is a file md() wrote at build
import { astro, FetchState } from 'astro/fetch'
import { build } from 'virtual:affordances-md/astro'
import { createMdHandler, type OutputReader, plainReader } from '../server/handler.ts'
import { linkFor, type MdRoutes, negotiate, pageRoute } from '../server/rules.ts'
import { onOrigin } from '../path.ts'

export const routes: MdRoutes = {
  pages: build.pages,
  handlers: build.handlers,
  public: build.public,
  literal: build.literal,
  aliases: build.aliases,
  exclude: build.exclude,
}
const prerendered = new Set(build.prerendered)

const NOT_FOUND =
  '<!doctype html><html><head><title>Not found</title></head><body><main><h1>Not found</h1><p>No page is at this URL.</p></main></body></html>'

// astro's own requests (actions, server islands, its image endpoint and assets) are never a page
const internal = /^\/_(?:actions|server-islands|image|astro)(?:\/|$)/
export const astroReader: OutputReader = {
  ...plainReader,
  name: 'Astro',
  passthrough: (request) => internal.test(new URL(request.url).pathname),
}

// a page through astro's whole pipeline, in process. under astro dev a prerendered page isn't in it (it 404s), so
// there it's fetched from the dev server, which renders every page
export const render = async (url: URL, init: RequestInit) => {
  const response = await astro(new FetchState(new Request(url, init)))
  if (response.status !== 404) return response
  // import.meta.env.DEV is vite's, replaced at build: a production server has no fallback at all
  if (import.meta.env.DEV) {
    const route = pageRoute(routes, url.pathname, { strict: false })?.route
    if (route && prerendered.has(route)) {
      void response.body?.cancel().catch(() => {})
      return fetch(url, init)
    }
  }
  // a page's empty 404 (return new Response(null, { status: 404 })) is astro's cue to serve the 404 page, which it does
  // for a request from outside, not for this one: md gets the page's own nothing, and a twin would pass it on for
  // astro to answer with the 404 page's html. a page of md's own stands in, so the twin is a markdown 404
  if (/^text\/html/i.test(response.headers.get('content-type') ?? '')) return response
  void response.body?.cancel().catch(() => {})
  return new Response(NOT_FOUND, {
    status: 404,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  })
}

// md's answer for a request, with its links on an origin that names the site. astro builds a request's url from its
// Host only when security.allowedDomains lets it, and otherwise from localhost and its own port, which names no site
// (and a link from the untrusted Host could be poisoned into a cached file). so: the request's url when astro trusted
// its Host; else the site's own origin, AFFORDANCES_ORIGIN (as a deploy sets it, for the graph too) or astro.config's
// site; else links relative to the site, without an origin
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
export const served = async (request: Request, answer: (request: Request) => Promise<Response>) => {
  const url = new URL(request.url)
  if (url.host === request.headers.get('host')) return answer(request)
  const env = process.env.AFFORDANCES_ORIGIN
  const own = env ? new URL(env).origin : build.site
  if (own) return answer(new Request(onOrigin(own, url.pathname + url.search), request))
  const response = await answer(request)
  if (!/^text\/(markdown|plain)/i.test(response.headers.get('content-type') ?? '')) return response
  const headers = new Headers(response.headers)
  headers.delete('content-length')
  // its canonical Link too, the page's own url
  const canonical = headers.get('link')
  if (canonical) headers.set('link', canonical.split(`${url.origin}/`).join('/'))
  const text = relative(await response.text(), url.origin)
  return new Response(text, { status: response.status, statusText: response.statusText, headers })
}

export const handler = createMdHandler({ routes: () => routes, reader: astroReader, render })

type Context = { request: Request }
type Next = () => Promise<Response>

export const onRequest = async ({ request }: Context, next: Next) => {
  if (negotiate(routes, request, astroReader.passthrough) !== undefined)
    return served(request, handler)
  const response = await next()
  if (!build.link || !/^text\/html/i.test(response.headers.get('content-type') ?? ''))
    return response
  const link = linkFor(routes, new URL(request.url))
  if (!link) return response
  // a response astro made can have immutable headers: the same body under headers of our own
  const headers = new Headers(response.headers)
  headers.append('link', link)
  if (!/(^|,)\s*accept\s*(,|$)/i.test(headers.get('vary') ?? '')) headers.append('vary', 'Accept')
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}
