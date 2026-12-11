// @affordances/astro/middleware: the middleware affordances() adds (order 'pre'), never imported by an app. at a graph
// page's own url it answers the graph (Accept: application/vnd.affordances+json, or ?affordances=1) and its action
// calls (a POST of the media type, or to ?affordances=1), answers /.well-known/affordances.json, and gives the page's
// html its Link. every request runs inside astro's context, for context()
import { compile, createHandler, graphLink, match, wantsGraph } from '@affordances/core'
import { WELL_KNOWN_PATH } from '@affordances/protocol'
import type { APIContext } from 'astro'
import { manifest, options } from 'virtual:affordances/astro'
import { within } from './context.ts'
import { originOf } from './origin.ts'

type Handler = (request: Request) => Promise<Response>
// ui mode is always on here: astro's actions aren't the ui path (decisions 4), so a page's own calls come to the
// endpoint, and each action declares ui: true to be one of them
const handlerFor = (origin?: string | string[]): Handler =>
  createHandler({
    manifest,
    ui: true,
    ...(options.allowedOrigins && { allowedOrigins: options.allowedOrigins }),
    ...(origin && { origin }),
  })
let configured: Handler | undefined
let trusted: Handler | undefined
let said = false
// the site's own origin, which a page's own call (ui mode) must come from: the one the app configured (the option,
// AFFORDANCES_ORIGIN, then site's origin); else the request's url, when astro trusted its Host (security.allowedDomains);
// else the Host the request was sent to. astro builds an untrusted request's url from localhost and its port, which no
// browser's Origin matches, so without this every deployed site's in-page calls would run under agent rules. the Host
// is for admission only: nothing the handler answers names it
const ready = (request: Request): Handler => {
  const origin = originOf(options.origin, options.site, process.env.AFFORDANCES_ORIGIN)
  if (origin) return (configured ??= handlerFor(origin))
  if (import.meta.env.PROD && !said) {
    said = true
    console.info(
      "[affordances] no origin is set, so a page's own calls are checked against the Host each request names. Set site in astro.config, or AFFORDANCES_ORIGIN, to the site's public url (https://shop.example): it's needed behind a proxy that rewrites Host, and it refuses a page on another name that resolves to this server",
    )
  }
  const url = new URL(request.url)
  const host = request.headers.get('host')
  if (!host || url.host === host) return (trusted ??= handlerFor())
  return handlerFor(`${url.protocol}//${host}`)
}

const routes = Object.keys(manifest.routes).map(compile)
const hasGraph = (pathname: string) => routes.some((route) => match(route, pathname))

export const onRequest = (context: APIContext, next: () => Promise<Response>) =>
  within(context, async () => {
    const { request, url } = context
    if (url.pathname === WELL_KNOWN_PATH && request.method === 'GET') return ready(request)(request)
    // a page with no graph is the page itself, as if this weren't here
    const graphed = hasGraph(url.pathname)
    if (graphed && wantsGraph(request)) return ready(request)(request)
    const response = await next()
    if (!graphed || !/^text\/html/i.test(response.headers.get('content-type') ?? ''))
      return response
    // a response astro made can have immutable headers: the same body under headers of our own
    const headers = new Headers(response.headers)
    headers.append('link', graphLink)
    if (!/(^|,)\s*accept\s*(,|$)/i.test(headers.get('vary') ?? '')) headers.append('vary', 'Accept')
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    })
  })
