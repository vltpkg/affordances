// @affordances/tanstack-start/server: the graph at each page's own url, as start's global request middleware. it
// answers a page's graph (Accept: application/vnd.affordances+json, or ?affordances=1), its action calls (a POST of
// the media type, or to ?affordances=1) and /.well-known/affordances.json, and gives each page whose route has a graph
// its Link. it runs inside start's request, so an action's auth and run can use getCookie and setCookie
import {
  compile,
  createHandler,
  graphLink,
  type HandlerOptions,
  type Manifest,
  match,
  wantsGraph,
} from '@affordances/core'
import { WELL_KNOWN_PATH } from '@affordances/protocol'
import { isRedirect } from '@tanstack/react-router'

// ui mode is always on here: start has no server actions a library can use, so a page's own calls come to the
// endpoint, and each action declares ui: true to be one of them
export type AffordancesOptions = Omit<
  HandlerOptions,
  'manifest' | 'basePath' | 'redirectFrom' | 'ui'
> & {
  // the app's manifest; defaults to the one the vite plugin generates
  manifest?: Manifest
}

// a redirect thrown with router's redirect(): where it goes
const redirectFrom = (error: unknown) => {
  if (!isRedirect(error)) return undefined
  const { href, to } = error.options as { href?: string; to?: string }
  return href ?? to
}

// the app's manifest, from the vite plugin's module: imported on the first request, since it imports the app's
// actions, and those may import what imports this
const appManifest = async (): Promise<Manifest> =>
  (await import('virtual:affordances/tanstack-start')).manifest

// the site's own origin: the option, or AFFORDANCES_ORIGIN. start has no setting of its own for it; without one, ui
// mode compares a page's Origin with the request's url, which its Host header decides, as next's server actions do
const originOf = (given: HandlerOptions['origin']) => given ?? process.env.AFFORDANCES_ORIGIN
let said = false

// start's request middleware arguments, as much of them as this reads: next() gives start's own result, which this
// returns as it came
type Args<Result extends { response: Response }> = {
  request: Request
  next: () => Promise<Result> | Result
}

// src/start.ts: createStart(() => ({ requestMiddleware: [createMiddleware().server(affordances())] }))
export const affordances = (options: AffordancesOptions = {}) => {
  const { manifest, ...rest } = options
  const found = () => (manifest ? Promise.resolve(manifest) : appManifest())
  let handler: Promise<(request: Request) => Promise<Response>> | undefined
  const ready = () =>
    (handler ??= found().then((app) => {
      const origin = originOf(rest.origin)
      if (!origin && process.env.NODE_ENV === 'production' && !said) {
        said = true
        console.info(
          "[affordances] no origin is set, so a page's own calls are checked against the url each request names. Set AFFORDANCES_ORIGIN to the site's public url (https://shop.example), or pass affordances({ origin }): it's needed behind a proxy that rewrites Host, and wanted on a server a private network can reach",
        )
      }
      return createHandler({
        redirectFrom,
        ...rest,
        manifest: app,
        ui: true,
        ...(origin && { origin }),
      })
    }))
  // the manifest's routes, to tell whether a page url has a graph without loading it
  let routes: Promise<ReturnType<typeof compile>[]> | undefined
  const hasGraph = async (pathname: string) => {
    routes ??= found().then((app) => Object.keys(app.routes).map(compile))
    return (await routes).some((route) => match(route, pathname))
  }

  return async <Result extends { response: Response }>({
    request,
    next,
  }: Args<Result>): Promise<Response | Result> => {
    const url = new URL(request.url)
    if (url.pathname === WELL_KNOWN_PATH && request.method === 'GET')
      return (await ready())(request)
    // a page with no graph is the page itself, as if this weren't here
    const graphed = await hasGraph(url.pathname)
    if (graphed && wantsGraph(request)) return (await ready())(request)
    const result = await next()
    const type = result.response.headers.get('content-type') ?? ''
    if (graphed && /^text\/html/i.test(type)) {
      result.response.headers.append('link', graphLink)
      result.response.headers.append('vary', 'Accept')
    }
    return result
  }
}
