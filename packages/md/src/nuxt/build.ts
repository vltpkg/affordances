// what md's nuxt module hands the app's server, and how it reads nuxt's pages and nitro's routes. a leaf: the server
// code imports this file's types and the module name only

export type Build = {
  // the app's pages and its server routes, as md's routes in next's folder syntax
  pages: string[]
  handlers: string[]
  // public/'s entries, as publicPattern reads them
  public: string[]
  literal: string[]
  aliases: [source: string, destination: string][]
  exclude: string[]
  // the Link header and <link rel="alternate"> on each page with a twin
  link: boolean
  // the site's url, for the twins nitro prerenders: their links name it rather than the build's localhost
  site?: string
}

// the virtual module the module gives nitro, for the server code's import
export const BUILD_MODULE = '#affordances-md/nuxt'

// a page as nuxt's pages:resolved gives it, as much of it as md reads
export type NuxtPage = { path: string; children?: NuxtPage[] }

// a vue-router path segment as next's, or each of the ways it can be there: a catch-all (:slug(.*)*) also matches no
// segment, as next's optional [[...slug]] does; an optional param (:lang?) is a route with it and one without; a param,
// alone in its segment or with text around it (post-:id()), matches the whole segment
const segments = (segment: string): (string | undefined)[] => {
  const rest = /^:(\w+)\([^)]*\)[*+]$/.exec(segment)
  if (rest) return [`[[...${rest[1]}]]`]
  const optional = /^:(\w+)(?:\([^)]*\))?\?$/.exec(segment)
  if (optional) return [`[${optional[1]}]`, undefined]
  const param = /:(\w+)/.exec(segment)
  return [param ? `[${param[1]}]` : segment]
}

// each route url a vue-router path stands for, in next's syntax
export const nextRoutes = (path: string): string[] => {
  let routes = ['']
  for (const segment of path.split('/').filter(Boolean)) {
    const ways = segments(segment)
    routes = routes.flatMap((route) =>
      ways.map((way) => (way === undefined ? route : `${route}/${way}`)),
    )
  }
  return [...new Set(routes.map((route) => route || '/'))]
}

// every page in nuxt's tree, its children's paths under their parents'
export const appPages = (pages: NuxtPage[], parent = ''): string[] => {
  const urls = new Set<string>()
  for (const page of pages) {
    const path = page.path.startsWith('/') ? page.path : `${parent.replace(/\/$/, '')}/${page.path}`
    for (const url of nextRoutes(path)) urls.add(url)
    for (const url of appPages(page.children ?? [], path)) urls.add(url)
  }
  return [...urls].toSorted()
}

// a nitro route (/api/products/:slug, /og/**, /files/**:path) in next's syntax
const nitroRoute = (route: string) =>
  route
    .split('/')
    .map((segment) => {
      const rest = /^\*\*(?::(\w+))?$/.exec(segment)
      if (rest) return `[[...${rest[1] ?? '_'}]]`
      return segment.replace(/^:(\w+)$/, '[$1]').replace(/^\*$/, '[_]')
    })
    .join('/') || '/'

// the app's server routes: not middleware, and not nuxt's own (/__nuxt_error, /_nuxt/…, its islands and payloads)
export const appHandlers = (handlers: { route?: string; middleware?: boolean }[]) =>
  [
    ...new Set(
      handlers
        .filter(({ route, middleware }) => route && !middleware && !route.startsWith('/_'))
        .map(({ route }) => nitroRoute(route!)),
    ),
  ].toSorted()
