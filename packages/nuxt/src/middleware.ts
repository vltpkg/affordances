// @affordances/nuxt/middleware: the server middleware the module adds, after the app's own, never imported by an app.
// at a graph page's own url it answers the graph (Accept: application/vnd.affordances+json, or ?affordances=1) and its
// action calls (a POST of the media type), and /.well-known/affordances.json; every other request goes on to the app
import {
  type Ctx,
  compile,
  createHandler,
  isAction,
  isState,
  type Manifest,
  match,
  wantsGraph,
} from '@affordances/core'
import { WELL_KNOWN_PATH } from '@affordances/protocol'
import { defineEventHandler, type H3Event, toWebRequest } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { build, pages } from '#affordances/nuxt'
import { pathUrl } from './build.ts'
import { withContext } from './runtime.ts'

type AnyState = Parameters<typeof isState>[0] & Manifest['routes'][string]['state']
type AnyAction = Manifest['routes'][string]['actions'][number]

// the graph pages' manifest: each page's state (its state file's default export) and actions (its actions file's
// exports that are actions), on each of its patterns
export const manifestOf = (given: typeof pages, name?: string): Manifest => {
  const routes: Manifest['routes'] = {}
  for (const page of given)
    for (const pattern of page.patterns) {
      const entry = (routes[pattern] ??= { actions: [] })
      if (isState(page.state?.default)) entry.state = page.state.default as AnyState
      entry.actions.push(...(Object.values(page.actions ?? {}).filter(isAction) as AnyAction[]))
    }
  return { ...(name && { name }), routes }
}

// the site's own origin: the module's option, AFFORDANCES_ORIGIN (as the server runs), then runtimeConfig.public.siteUrl
// (NUXT_PUBLIC_SITE_URL, the site-config convention), each compared with Origin only; false skips the last two
export const originOf = (
  given: string | string[] | false | undefined,
  env: string | undefined,
  siteUrl: unknown,
): string | string[] | undefined => {
  if (given === false) return undefined
  if (given !== undefined) return given
  if (env) return new URL(env).origin
  return typeof siteUrl === 'string' && siteUrl ? new URL(siteUrl).origin : undefined
}

let manifest: Manifest | undefined
let compiled: ReturnType<typeof compile>[] | undefined
let handler: ((request: Request) => Promise<Response>) | undefined
const app = () => (manifest ??= manifestOf(pages, build.name))
const hasGraph = (pathname: string) =>
  (compiled ??= Object.keys(app().routes).map(compile)).some((route) => match(route, pathname))
const ready = () => {
  if (handler) return handler
  const own = originOf(
    build.origin,
    process.env.AFFORDANCES_ORIGIN,
    useRuntimeConfig().public?.siteUrl,
  )
  if (!own && process.env.NODE_ENV === 'production')
    console.info(
      "[affordances] no origin is set, so a page's own calls are checked against the url each request names, which nitro builds from the Host header. Set AFFORDANCES_ORIGIN, NUXT_PUBLIC_SITE_URL or the module's origin to the site's public url (https://shop.example)",
    )
  // ui mode is on: nuxt has no form actions, so a page's own calls come to the endpoint, for actions declaring ui: true
  handler = createHandler({
    manifest: app(),
    ui: true,
    ...(build.allowedOrigins && { allowedOrigins: build.allowedOrigins }),
    ...(own && { origin: own }),
  })
  return handler
}

// whether the request is the graph's: the site index, or a graph page asked for its graph or sent an action call
const owns = (event: H3Event) => {
  const { pathname } = pathUrl(event.path)
  if (pathname === WELL_KNOWN_PATH) return event.method === 'GET'
  if (!hasGraph(pathname)) return false
  // core reads the method, the Accept and Content-Type headers and ?affordances=1
  return wantsGraph(
    new Request(pathUrl(event.path), {
      method: event.method,
      headers: event.headers,
    }),
  )
}

export default defineEventHandler(async (event) => {
  if (!owns(event)) return undefined
  const request = toWebRequest(event)
  return withContext({ event, request }, () => ready()(request))
})

export type { Ctx }
