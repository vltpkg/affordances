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
  // paths.origin, then adapter-node's ORIGIN, each compared with Origin only; else the request's url (the Host header).
  // false skips all three, for a preview whose url changes
  origin?: string | string[] | false
  // origins besides the site's own that may make cookie-authenticated agent calls. they never admit ui mode
  allowedOrigins?: string[]
}

// the site's own origin: the option, AFFORDANCES_ORIGIN (as the server runs), paths.origin's origin, then adapter-node's
// ORIGIN, the deploy's public url (intake 11:28Z). false skips all but the option
export const originOf = (
  given: string | string[] | false | undefined,
  pathsOrigin: string | undefined,
  env: string | undefined,
  adapterOrigin?: string,
): string | string[] | undefined => {
  if (given === false) return undefined
  if (given !== undefined) return given
  if (env) return env
  if (pathsOrigin) return new URL(pathsOrigin).origin
  return adapterOrigin ? new URL(adapterOrigin).origin : undefined
}

// a request url the adapter built from its configuration, not from the Host header: adapter-node's ORIGIN under an
// envPrefix (which only adapter-node's own build can read) gives every request the configured url whatever Host it
// names. a rebound page names a foreign Host, so its url's origin is then the site's own, compared as configured
export const configuredUrl = (request: Request) => {
  const host = request.headers.get('host')
  const url = new URL(request.url)
  return host && host !== url.host ? url.origin : undefined
}

type Cookies = {
  set: (name: string, value: string, options: { path: string } & Record<string, unknown>) => void
  serialize: (
    name: string,
    value: string,
    options: { path: string } & Record<string, unknown>,
  ) => string
}
type Event = { request: Request; url: URL; cookies?: Cookies }

// kit puts the cookies set through event.cookies only on resolve()'s response, and an answer of the handler's is the
// handle's own: the cookies a run or a state loader sets (cookies.delete sets too) are kept, as kit writes them, for it
const recordCookies = (cookies: Cookies | undefined) => {
  const lines: string[] = []
  if (!cookies) return lines
  const set = cookies.set.bind(cookies)
  cookies.set = (name, value, options) => {
    set(name, value, options)
    lines.push(cookies.serialize(name, value, options))
  }
  return lines
}
const withCookies = (response: Response, lines: string[]) => {
  if (lines.length === 0) return response
  const headers = new Headers(response.headers)
  for (const line of lines) headers.append('set-cookie', line)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}
type Resolve<E extends Event> = (event: E) => Response | Promise<Response>

export const affordancesHandle = ({ origin, allowedOrigins }: AffordancesHandleOptions = {}) => {
  let manifest: Manifest | undefined
  let routes: ReturnType<typeof compile>[] | undefined
  // one handler per own origin: a deploy's is the same on every request, so this holds one or two
  const handlers = new Map<string, (request: Request) => Promise<Response>>()
  let said = false
  const app = () => (manifest ??= manifestOf(modules, build.name))
  const hasGraph = (pathname: string) =>
    (routes ??= Object.keys(app().routes).map(compile)).some((route) => match(route, pathname))
  // ui mode is always on here: kit's form actions are the no-JS path (formAction), and a page's own client-side calls
  // come to the endpoint, for actions that declare ui: true
  const ready = (request: Request) => {
    const own =
      originOf(origin, build.pathsOrigin, process.env.AFFORDANCES_ORIGIN, process.env.ORIGIN) ??
      (origin === false ? undefined : configuredUrl(request))
    const key = JSON.stringify(own ?? null)
    const made = handlers.get(key)
    if (made) return made
    if (!own && process.env.NODE_ENV === 'production' && !said) {
      said = true
      console.info(
        "[affordances] no origin is set, so a page's own calls are checked against the url each request names, which adapter-node builds from the Host header. Set ORIGIN, AFFORDANCES_ORIGIN or paths.origin to the site's public url (https://shop.example)",
      )
    }
    const handler = createHandler({
      manifest: app(),
      ui: true,
      ...(allowedOrigins && { allowedOrigins }),
      ...(own && { origin: own }),
    })
    handlers.set(key, handler)
    return handler
  }
  return async <E extends Event>({ event, resolve }: { event: E; resolve: Resolve<E> }) => {
    const { request, url } = event
    if (url.pathname === WELL_KNOWN_PATH && request.method === 'GET') return ready(request)(request)
    // a page with no graph is the page itself, as if this weren't here
    const graphed = hasGraph(url.pathname)
    if (graphed && wantsGraph(request)) {
      const cookies = recordCookies(event.cookies)
      return withCookies(await ready(request)(request), cookies)
    }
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
