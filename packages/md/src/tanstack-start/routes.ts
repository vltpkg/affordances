// the app's pages and server routes, read off the route tree TanStack Router generated (src/routeTree.gen.ts), as md's
// routes in next's folder syntax: /products/$slug is /products/[slug]. read from the tree the app runs, so a route
// added under vite dev is there on its next request

// the part of a route md reads: what the generated tree sets on it (id, path, its children) and what its file gave it
export type RouteNode = {
  options?: { id?: string; path?: string; component?: unknown; server?: { handlers?: unknown } }
  children?: Record<string, RouteNode> | RouteNode[]
}

// a path segment in next's syntax, or each of the ways it can be there: an optional param ({-$lang}) is a route with it
// and one without. a param with text around it in its segment (post-{$id}) matches the whole segment, as [id] does
const segments = (segment: string): (string | undefined)[] => {
  // [.] and the like escape a character that would mean something else; the url has it as it is
  const plain = segment.replace(/\[([^\]]*)\]/g, '$1')
  if (plain === '$' || plain === '{$}') return ['[...splat]']
  const optional = /^\{-\$(\w+)\}$/.exec(plain)
  if (optional) return [`[${optional[1]}]`, undefined]
  const param = /^\$(\w+)$/.exec(plain) ?? /\{-?\$(\w+)\}/.exec(plain)
  return [param ? `[${param[1]}]` : plain]
}

// each route url a tanstack path stands for, in next's syntax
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

const childrenOf = (route: RouteNode) =>
  Array.isArray(route.children) ? route.children : Object.values(route.children ?? {})

// the tree's pages and server routes: a route with a server handler and no component answers its url itself
// (/llms.txt), so it's a handler, never a page with a twin. pathless layouts (_auth) add no url of their own
export const treeRoutes = (root: RouteNode) => {
  const pages = new Set<string>()
  const handlers = new Set<string>()
  const walk = (route: RouteNode, parent: string) => {
    for (const child of childrenOf(route)) {
      const { path, component, server } = child.options ?? {}
      const full = path === undefined ? parent : `${parent}/${path}`.replace(/\/+/g, '/')
      if (path !== undefined) {
        const into = server?.handlers && !component ? handlers : pages
        for (const url of nextRoutes(full)) into.add(url)
      }
      walk(child, full)
    }
  }
  walk(root, '')
  for (const url of handlers) pages.delete(url)
  return { pages: [...pages].toSorted(), handlers: [...handlers].toSorted() }
}
