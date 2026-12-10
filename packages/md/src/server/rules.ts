// the rules and matchers every adapter's negotiation, the handler and llms share: twin urls, the Link value, and the
// page a url is among the app's routes. a leaf: it imports neither the converter nor the markdown.ts routes, so a
// proxy or middleware that needs only these stays small
import { mdPath } from '../path.ts'
import {
  compileDestination,
  publicPattern,
  routeSegment,
  sourceParams,
  sourceRegex,
} from './patterns.ts'

// the app's routes as its adapter found them at build time: what the rules, the handler and llms read. each adapter
// passes them its own way (next through next.config's env); one object per build, since what's compiled from it is
// kept per object
export type MdRoutes = {
  // the app's pages, as route urls in next's folder syntax: /, /blog/[slug], /docs/[[...path]]
  pages: string[]
  // route handlers outside api/ (/llms.txt, /og/[slug]), which a url can route to instead of a page
  handlers: string[]
  // public/'s entries, as publicPattern reads them
  public: string[]
  // md({ literalMd })'s sources: routes whose own urls may end in .md
  literal: string[]
  // md({ aliases }): public url sources and the route urls they render
  aliases: [source: string, destination: string][]
  // md({ exclude }): sources whose pages md leaves alone: no twin, no Link, no llms entry
  exclude?: string[]
}

// where `affordances-md init` puts next's route handler; a request made straight to it skipped a page-scoped gate
export const MD_PATH = '/api/affordances/md'
// set on the handler's own fetch of the page, so it never gets rewritten back to markdown
export const RENDER_HEADER = 'x-affordances-md-render'
// a gate's rewrite or status, adopted by mdProxy for a markdown request: md()'s per-build token, the gate's status,
// and the page, set on the rewrite's request headers. the handler takes it only with the token
export const ADOPT_HEADER = 'x-affordances-md-adopt'

export type Has = { type: 'header' | 'query'; key: string; value?: string }
export const accepts: Has[] = [{ type: 'header', key: 'accept', value: '.*text/markdown.*' }]
// pages: not api routes, not next's internals. a dot is fine (/version/5.3.0, /package/chart.js): a file in public/
// still comes back as itself, since the handler passes anything that isn't html through. .md is left to afterFiles,
// so a real .md file in public/ wins
export const pagePattern = '(?!api/|_next/)(?!.*\\.md$).+'

// the handler's own url prefix, as next matches it: case-insensitive
export const handlerPrefix = new RegExp(`^${MD_PATH}(?=/|$)`, 'i')
// the handler's path for a page: / → /api/affordances/md, /x → /api/affordances/md/x
export const handlerPath = (page: string) => `${MD_PATH}${page === '/' ? '' : page}`
// the page a markdown request is for, from every shape next hands the handler: /api/affordances/md/x, /x.md,
// /index.md, and /x asked for with Accept → /x and /. case-insensitive, like next's own matching
export const mdPagePath = (pathname: string) =>
  pathname
    .replace(handlerPrefix, '')
    .replace(/(^|\/)index\.md$/i, '/')
    .replace(/\.md$/i, '') || '/'

// next's `has` and `missing`: a header or query param that's present, not empty, and matches the value pattern if
// there is one
// each rule's value compiled once: mdRewrite runs on every request a proxy.ts sees
const patterns = new Map<string, RegExp>()
const pattern = (value: string) => {
  const compiled = patterns.get(value) ?? new RegExp(`^${value}$`)
  patterns.set(value, compiled)
  return compiled
}
export const present = (request: Request, url: URL, { type, key, value }: Has) => {
  const actual = type === 'query' ? url.searchParams.get(key) : request.headers.get(key)
  return Boolean(actual) && (!value || pattern(value).test(actual!))
}
export const matches = (
  request: Request,
  url: URL,
  { has = [], missing = [] }: { has?: Has[]; missing?: Has[] },
) => has.every((h) => present(request, url, h)) && !missing.some((h) => present(request, url, h))

// the rewrites' paths as regexes; the header and query conditions are read off the rules themselves
export const pageRegex = new RegExp(`^/(?:${pagePattern})$`, 'i')
export const isPage = (pathname: string) => pathname === '/' || pageRegex.test(pathname)
export const suffixRegex = /^\/(?!api\/|_next\/)(?:[^/]+\/)*[^/]+\.md$/i

// what's compiled from a build's routes, once per routes object: the rules run on every request a proxy sees
const compiled = <T>(build: (routes: MdRoutes) => T) => {
  const cache = new WeakMap<MdRoutes, T>()
  return (routes: MdRoutes) => {
    if (!cache.has(routes)) cache.set(routes, build(routes))
    return cache.get(routes)!
  }
}

// a .md path on a md({ literalMd }) route, which may be a page of its own (/package/readme.md) or a twin
const literalRoutes = compiled((routes) => routes.literal.map((source) => sourceRegex(source)))
// matched against the url as it was requested, like the rewrites these sources feed: list a public shape an alias maps
// (/package/@:scope/:name) as it is, not the route it maps onto
export const isLiteral = (routes: MdRoutes, pathname: string) => {
  const literal = literalRoutes(routes)
  return (
    literal.length > 0 && /\.md$/i.test(pathname) && literal.some((route) => route.test(pathname))
  )
}

// md({ exclude }): whether md leaves a page alone, matched against the page a request is for (/admin/x for /admin/x.md
// and /admin/x asked for with Accept), as next matches a source: case-insensitive
const excludeRoutes = compiled((routes) =>
  (routes.exclude ?? []).map((source) => sourceRegex(source)),
)
export const isExcluded = (routes: MdRoutes, page: string) =>
  excludeRoutes(routes).some((source) => source.test(page))

// md({ aliases }), each compiled once per build
const aliasRules = compiled((routes) =>
  routes.aliases.map(([source, destination]) => ({
    regex: sourceRegex(source, ''),
    names: sourceParams(source),
    fill: compileDestination(destination),
  })),
)
// a path next routes no page to: one with an empty segment (//, a trailing /), which strict matching never takes
const emptySegment = (pathname: string) =>
  pathname !== '/' && pathname.split('/').slice(1).includes('')

// the app/ route url a public url renders, from the first alias whose source matches it, or undefined. matched as
// strictly as next routes a page (case-sensitive, no empty segment), so a url a proxy.ts matcher might miss
// (/Package/@a/b) never stands for the route
export const aliasPath = (routes: MdRoutes, pathname: string): string | undefined => {
  if (emptySegment(pathname)) return undefined
  for (const { regex, names, fill } of aliasRules(routes)) {
    const match = regex.exec(pathname)
    if (match) return fill(Object.fromEntries(names.map((name, i) => [name, match[i + 1]])))
  }
  return undefined
}

// public/'s files, and whether a url is one of them (or under a folder that stands for its files)
const publicRegex = compiled((routes) => {
  const found = publicPattern(routes.public)
  return found ? new RegExp(`^/(?:${found})$`) : undefined
})
export const isPublicFile = (routes: MdRoutes, pathname: string) =>
  publicRegex(routes)?.test(pathname) ?? false

export const LINK = 'rel="alternate"; type="text/markdown"'

// a page url's .md twin, its query kept. set on the url itself, so a path that starts with //host (/.//evil.test/x
// resolves to one) stays a path on this site
export const twinUrl = (url: URL) => {
  const twin = new URL(url)
  twin.pathname = mdPath(url.pathname)
  return twin
}

// where a redirect answering a markdown request goes: a same-origin target's .md twin, with its search, or undefined
// for another origin, which is passed on as it is. a twin path that starts with //host (a return-to of /.//evil.test/x
// is same-origin) gets /. so a client resolves it as a path on this site, never as another site
export const twinLocation = (routes: MdRoutes, target: URL, from: URL) => {
  // only a page that has a twin: an api route, a route handler (/auth/login) or a file stays as it is
  if (target.origin !== from.origin || !hasTwin(routes, target.pathname)) return undefined
  const twin = mdPath(target.pathname)
  return `${twin.startsWith('//') ? '/.' : ''}${twin}${target.search}`
}
export const apiRoute = /^\/api(\/|$)/i

// a route's segments ranked as next ranks them: static, then [param], then [...catchAll], then [[...optional]]
const RANK = { static: 0, one: 1, some: 2, any: 3 }
const rank = (segment: string) => RANK[routeSegment(segment).kind]
const byRank = (a: string, b: string) => {
  const [x, y] = [a.split('/').slice(1), b.split('/').slice(1)]
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    const order = rank(x[i] ?? '') - rank(y[i] ?? '')
    if (order) return order
  }
  return y.length - x.length
}
// a param as next gives it to the page: still encoded, in next's own encoding (x=1 is x%3D1)
const asParam = (segment: string) => {
  try {
    return encodeURIComponent(decodeURIComponent(segment))
  } catch {
    return segment
  }
}
// a route as next ranks and matches it: its segments, read once, and whether it's a route handler (/llms.txt) rather
// than a page
type Ranked = {
  route: string
  handler: boolean
  segments: { segment: string; kind: keyof typeof RANK; name: string }[]
  whole: boolean
}
const compile = (route: string, handler: boolean): Ranked => {
  const segments = route
    .split('/')
    .slice(1)
    .filter(Boolean)
    .map((segment) => ({ segment, ...routeSegment(segment) }))
  // a catch-all takes the rest of the path; otherwise the path has as many segments as the route
  return { route, handler, segments, whole: segments.some(({ kind }) => RANK[kind] >= 2) }
}
// a route's params for a path's segments, or undefined when it isn't that route's
const routeParams = ({ segments, whole }: Ranked, parts: string[], strict: boolean) => {
  const params: Record<string, string | string[]> = {}
  const matched = segments.every(({ segment, kind, name }, i) => {
    if (kind === 'some' || kind === 'any') {
      const rest = parts.slice(i)
      if (rest.length) params[name] = rest.map(asParam)
      return rest.length > 0 || kind === 'any'
    }
    if (kind === 'one') {
      if (!parts[i]) return false
      params[name] = asParam(parts[i]!)
      return true
    }
    return strict ? parts[i] === segment : parts[i]?.toLowerCase() === segment.toLowerCase()
  })
  return matched && (whole || parts.length === segments.length) ? params : undefined
}

// the build's pages and route handlers, and the given routes, in next's order, so a route handler and a page are the
// same question next answers (/llms.txt before /[...slug], /og/about before /og/[slug]). compiled once per build and
// list of given routes
const rankedBy = compiled(() => new Map<string, Ranked[]>())
const rankedRoutes = (routes: MdRoutes, given: string[]) => {
  const byGiven = rankedBy(routes)
  const key = given.join('\0')
  let ranked = byGiven.get(key)
  if (!ranked) {
    const handlers = new Set(routes.handlers)
    ranked = [...new Set([...routes.pages, ...handlers, ...given])]
      .toSorted(byRank)
      .map((route) => compile(route, handlers.has(route)))
    byGiven.set(key, ranked)
  }
  return ranked
}

const internal = /^\/(?:api|_next)(?:\/|$)/i
// the page a pathname is, among the build's pages (and any routes given), with its params: through the first alias
// that matches, never an api route or next's internals. strict, for markdown.ts, as next's own page routing is:
// case-sensitive, segments compared and passed on as requested (next gives a page its params encoded too), and no
// empty segment (//, a trailing /); the rewrites match loosely, so /Dashboard/1.md or /%64ashboard/1.md can reach the
// handler without a path-scoped proxy.ts matcher seeing it, and those never get a markdown.ts. loose, for twins, as
// next's rewrites match: case-insensitive
export const pageRoute = (
  routes: MdRoutes,
  pathname: string,
  { strict, routes: given = [] }: { strict: boolean; routes?: string[] },
) => {
  const routed = aliasPath(routes, pathname) ?? pathname
  if (internal.test(pathname) || internal.test(routed)) return undefined
  if (strict && emptySegment(routed)) return undefined
  const parts = routed === '/' ? [] : routed.split('/').slice(1)
  for (const candidate of rankedRoutes(routes, given)) {
    const params = routeParams(candidate, parts, strict)
    if (params) return { route: candidate.route, params, handler: candidate.handler }
  }
  return undefined
}

// whether a url on this site has a markdown twin: a page url (not an api route, next's internals or a .md file, except
// a literalMd page) that is one of the build's pages or maps onto one through an alias. without pages (an adapter that
// found none, a test) every page url does
// a route handler that next routes the url to (/llms.txt), or a file in public/ (/openapi.json), is never a page with a
// twin
export const hasTwin = (routes: MdRoutes, pathname: string) => {
  const path = pathname.replace(/(.)\/$/, '$1')
  if (!(path === '/' || pageRegex.test(path) || isLiteral(routes, path))) return false
  if (isExcluded(routes, path)) return false
  // a file in public/, which next serves before a dynamic page could answer for it
  if (isPublicFile(routes, path)) return false
  if (!routes.pages.length) return true
  const found = pageRoute(routes, path, { strict: false })
  return found !== undefined && !found.handler
}

// the page a markdown request is for, as an adapter's middleware asks it of each request: /x.md and /index.md, and a
// page url asked for with Accept: text/markdown, give the page's path (a literalMd route's .md path kept whole, so the
// handler can tell the page readme.md from a twin); undefined for anything else, the handler's own render among them,
// and any request the framework's reader passes through (its own payloads). the decision next's rewrites encode
export const negotiate = (
  routes: MdRoutes,
  request: Request,
  passthrough: (request: Request) => boolean = () => false,
) => {
  const url = new URL(request.url)
  if (request.headers.has(RENDER_HEADER) || passthrough(request)) return undefined
  const asked = isPage(url.pathname) && present(request, url, accepts[0]!)
  if (!asked && !suffixRegex.test(url.pathname)) return undefined
  const page = isLiteral(routes, url.pathname) ? url.pathname : mdPagePath(url.pathname)
  // an excluded page's request is the page's own, as if md weren't there
  return isExcluded(routes, page) ? undefined : page
}

// the Link value for a page response, `</x.md>; rel="alternate"; type="text/markdown"`, when its url has a twin;
// undefined for anything else (an api route, a file in public/, a route handler, a .md url). resolved, so a path that
// starts with //host (/.//evil.test/x is one) is never handed out as another site's link
export const linkFor = (routes: MdRoutes, url: URL) => {
  if (!hasTwin(routes, url.pathname)) return undefined
  const twin = new URL(mdPath(url.pathname), url)
  if (twin.origin !== url.origin) return undefined
  return `<${twin.pathname}>; ${LINK}`
}
