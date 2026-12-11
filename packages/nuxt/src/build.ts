// what the module hands the app's server, and how it reads nuxt's pages. a leaf: the server code imports its types and
// the module name only

// the virtual module the module gives nitro: each graph page's patterns with its state and actions modules, and the
// module's options
export const BUILD_MODULE = '#affordances/nuxt'
export type Build = { name?: string; origin?: string | string[] | false; allowedOrigins?: string[] }

// a page's graph files, beside its .vue: cart.state.server.ts and cart.actions.server.ts
export const GRAPH_FILE = /\.(state|actions)\.server\.(ts|js)$/
// an import of one, with or without its extension
export const GRAPH_IMPORT = /\.(state|actions)\.server(\.(ts|js))?$/

// a request's path (event.path) as a url, for its pathname and query: joined as text on a placeholder origin, so a path
// that starts with // (//, //?a, //evil.example/x) is a path, never a host or an invalid url, and the origin is checked
export const pathUrl = (path: string) => {
  const url = new URL(`http://path${path.startsWith('/') ? path : `/${path}`}`)
  if (url.origin !== 'http://path')
    throw new TypeError(`[affordances] ${JSON.stringify(path)} isn't a path`)
  return url
}

// a page as nuxt's pages:extend and pages:resolved give it, as much of it as the module reads
export type NuxtPage = { path: string; file?: string; children?: NuxtPage[] }

// a vue-router path segment as core's (next's) pattern, or each of the ways it can be there, as md/nuxt reads them: a
// catch-all (:slug(.*)*) also matches no segment; an optional param (:lang?) is a route with it and one without
const segments = (segment: string): (string | undefined)[] => {
  const rest = /^:(\w+)\([^)]*\)[*+]$/.exec(segment)
  if (rest) return [`[[...${rest[1]}]]`]
  const optional = /^:(\w+)(?:\([^)]*\))?\?$/.exec(segment)
  if (optional) return [`[${optional[1]}]`, undefined]
  const param = /:(\w+)/.exec(segment)
  return [param ? `[${param[1]}]` : segment]
}
// each pattern a vue-router path stands for
export const patterns = (path: string): string[] => {
  let routes = ['']
  for (const segment of path.split('/').filter(Boolean)) {
    const ways = segments(segment)
    routes = routes.flatMap((route) =>
      ways.map((way) => (way === undefined ? route : `${route}/${way}`)),
    )
  }
  return [...new Set(routes.map((route) => route || '/'))]
}

// a graph page: its patterns, and the files beside its .vue that exist
export type GraphPage = { path: string; patterns: string[]; state?: string; actions?: string }
// every page in nuxt's tree with a graph file beside it, its children's paths under their parents'
export const graphPages = (
  pages: NuxtPage[],
  exists: (file: string) => boolean,
  parent = '',
): GraphPage[] =>
  pages.flatMap((page) => {
    const path = page.path.startsWith('/') ? page.path : `${parent.replace(/\/$/, '')}/${page.path}`
    const base = page.file?.replace(/\.vue$/, '')
    const found: GraphPage = { path, patterns: patterns(path) }
    for (const kind of ['state', 'actions'] as const)
      for (const ext of ['ts', 'js']) {
        const file = `${base}.${kind}.server.${ext}`
        if (base && base !== page.file && !found[kind] && exists(file)) found[kind] = file
      }
    return [
      ...(found.state || found.actions ? [found] : []),
      ...graphPages(page.children ?? [], exists, path),
    ]
  })

// the pages nuxt scanned, without the graph files: nuxt makes every .ts under pages/ a route
export const withoutGraphFiles = (pages: NuxtPage[]) => {
  for (let i = pages.length - 1; i >= 0; i--) {
    const page = pages[i]!
    if (page.file && GRAPH_FILE.test(page.file)) pages.splice(i, 1)
    else if (page.children) withoutGraphFiles(page.children)
  }
  return pages
}

// the virtual module's code: each graph page's patterns and its modules, imported as nitro bundles the server
export const moduleCode = (pages: GraphPage[], build: Build) => {
  const imports: string[] = []
  const entries = pages.map((page, i) => {
    const parts = [`patterns: ${JSON.stringify(page.patterns)}`]
    for (const kind of ['state', 'actions'] as const) {
      const file = page[kind]
      if (!file) continue
      imports.push(`import * as ${kind}${i} from ${JSON.stringify(file)}`)
      parts.push(`${kind}: ${kind}${i}`)
    }
    return `{ ${parts.join(', ')} }`
  })
  return [
    ...imports,
    `export const pages = [${entries.join(', ')}]`,
    `export const build = ${JSON.stringify(build)}`,
  ].join('\n')
}
