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

let handler: ((request: Request) => Promise<Response>) | undefined
let said = false
// ui mode is always on here: astro's actions aren't the ui path (decisions 4), so a page's own calls come to the
// endpoint, and each action declares ui: true to be one of them
const ready = () => {
  if (handler) return handler
  const origin = originOf(options.origin, options.site, process.env.AFFORDANCES_ORIGIN)
  if (!origin && import.meta.env.PROD && !said) {
    said = true
    console.info(
      "[affordances] no origin is set, so a page's own calls are checked against the url each request names. Set site in astro.config, or AFFORDANCES_ORIGIN, to the site's public url (https://shop.example): it's needed behind a proxy that rewrites Host, and wanted on a server a private network can reach",
    )
  }
  handler = createHandler({
    manifest,
    ui: true,
    ...(options.allowedOrigins && { allowedOrigins: options.allowedOrigins }),
    ...(origin && { origin }),
  })
  return handler
}

const routes = Object.keys(manifest.routes).map(compile)
const hasGraph = (pathname: string) => routes.some((route) => match(route, pathname))

export const onRequest = (context: APIContext, next: () => Promise<Response>) =>
  within(context, async () => {
    const { request, url } = context
    if (url.pathname === WELL_KNOWN_PATH && request.method === 'GET') return ready()(request)
    // a page with no graph is the page itself, as if this weren't here
    const graphed = hasGraph(url.pathname)
    if (graphed && wantsGraph(request)) return ready()(request)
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
