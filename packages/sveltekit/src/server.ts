// @affordances/sveltekit/server: affordancesHandle(), the one line in hooks.server.ts: export const handle =
// sequence(mdHandle(), affordancesHandle()). at a graph page's own url it answers the graph (Accept:
// application/vnd.affordances+json, or ?affordances=1) and its action calls (a POST of the media type, which kit's csrf
// check, for form content types, lets through), answers /.well-known/affordances.json, and gives the page's html its
// Link
import {
  compile,
  createHandler,
  graphLink,
  type Manifest,
  match,
  wantsGraph,
} from '@affordances/core'
import { WELL_KNOWN_PATH } from '@affordances/protocol'
import { build, modules } from 'virtual:affordances/sveltekit'
import { manifestOf } from './routes.ts'

export type AffordancesHandleOptions = {
  // the site's own origin, which a page's own call (ui mode) must come from: by default AFFORDANCES_ORIGIN, then kit's
  // paths.origin, then the request's url (adapter-node's ORIGIN where the deploy sets it, else the Host header). false
  // skips AFFORDANCES_ORIGIN and paths.origin
  origin?: string | string[] | false
  // origins besides the site's own that may make cookie-authenticated agent calls. they never admit ui mode
  allowedOrigins?: string[]
}

// the site's own origin: the option, AFFORDANCES_ORIGIN (as the server runs), then paths.origin's origin
export const originOf = (
  given: string | string[] | false | undefined,
  pathsOrigin: string | undefined,
  env: string | undefined,
): string | string[] | undefined => {
  if (given === false) return undefined
  if (given !== undefined) return given
  if (env) return env
  return pathsOrigin ? new URL(pathsOrigin).origin : undefined
}

type Event = { request: Request; url: URL }
type Resolve<E extends Event> = (event: E) => Response | Promise<Response>

export const affordancesHandle = ({ origin, allowedOrigins }: AffordancesHandleOptions = {}) => {
  let manifest: Manifest | undefined
  let routes: ReturnType<typeof compile>[] | undefined
  let handler: ((request: Request) => Promise<Response>) | undefined
  let said = false
  const app = () => (manifest ??= manifestOf(modules, build.name))
  const hasGraph = (pathname: string) =>
    (routes ??= Object.keys(app().routes).map(compile)).some((route) => match(route, pathname))
  // ui mode is always on here: kit's form actions are the no-JS path (formAction), and a page's own client-side calls
  // come to the endpoint, for actions that declare ui: true
  const ready = () => {
    if (handler) return handler
    const own = originOf(origin, build.pathsOrigin, process.env.AFFORDANCES_ORIGIN)
    if (!own && process.env.NODE_ENV === 'production' && !said) {
      said = true
      console.info(
        "[affordances] no origin is set, so a page's own calls are checked against the url each request names, which adapter-node builds from the Host header unless ORIGIN is set. Set ORIGIN, AFFORDANCES_ORIGIN or paths.origin to the site's public url (https://shop.example)",
      )
    }
    handler = createHandler({
      manifest: app(),
      ui: true,
      ...(allowedOrigins && { allowedOrigins }),
      ...(own && { origin: own }),
    })
    return handler
  }
  return async <E extends Event>({ event, resolve }: { event: E; resolve: Resolve<E> }) => {
    const { request, url } = event
    if (url.pathname === WELL_KNOWN_PATH && request.method === 'GET') return ready()(request)
    // a page with no graph is the page itself, as if this weren't here
    const graphed = hasGraph(url.pathname)
    if (graphed && wantsGraph(request)) return ready()(request)
    const response = await resolve(event)
    if (!graphed || !/^text\/html/i.test(response.headers.get('content-type') ?? ''))
      return response
    // kit's responses can have immutable headers: the same body under headers of our own
    const headers = new Headers(response.headers)
    headers.append('link', graphLink)
    if (!/(^|,)\s*accept\s*(,|$)/i.test(headers.get('vary') ?? '')) headers.append('vary', 'Accept')
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    })
  }
}
