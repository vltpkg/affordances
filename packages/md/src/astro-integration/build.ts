// what md()'s integration hands the app's middleware, and how it reads astro's routes. a leaf: the middleware imports
// this file's types and the module name only

export type Build = {
  // the app's pages and endpoints, as md's routes in next's folder syntax
  pages: string[]
  handlers: string[]
  // public/'s entries, as publicPattern reads them
  public: string[]
  literal: string[]
  aliases: [source: string, destination: string][]
  exclude: string[]
  // the Link header on each on-demand page with a twin
  link: boolean
  // the route urls astro prerenders, whose twins are files written at build
  prerendered: string[]
  // astro.config's site, its origin only: the origin md's links name when astro didn't trust a request's Host
  site?: string
}

// the virtual module md()'s integration answers for the middleware's import
export const BUILD_MODULE = 'virtual:affordances-md/astro'

// a route as astro:routes:resolved gives it, as much of it as md reads
export type AstroRoute = {
  pattern: string
  type: string
  origin: string
  isPrerendered: boolean
}

// an astro route pattern in next's syntax: astro's [...rest] also matches no segment at all, so it's next's optional
// [[...rest]]
export const nextRoute = (pattern: string) => pattern.replace(/\[\.\.\.(\w+)\]/g, '[[...$1]]')

// the app's own pages and endpoints: not astro's internal routes (/_actions, /_server-islands), an integration's
// injected ones, or its 404 and 500 pages
export const appRoutes = (routes: AstroRoute[]) => {
  const own = routes.filter(
    (route) => route.origin === 'project' && !['/404', '/500'].includes(route.pattern),
  )
  const pages = own.filter((route) => route.type === 'page')
  return {
    pages: pages.map((route) => nextRoute(route.pattern)),
    handlers: own
      .filter((route) => route.type === 'endpoint')
      .map((route) => nextRoute(route.pattern)),
    prerendered: pages
      .filter((route) => route.isPrerendered)
      .map((route) => nextRoute(route.pattern)),
  }
}
