// what md()'s vite plugin hands the app's server at build time, besides its route tree
export type Build = {
  // public/'s entries, as publicPattern reads them
  public: string[]
  literal: string[]
  aliases: [source: string, destination: string][]
  exclude: string[]
  // the Link header on each page with a twin
  link: boolean
  // md({ origin })'s origin: the one md's links name, before AFFORDANCES_ORIGIN
  origin?: string
  // vite dev, whose allowedHosts check refuses a Host that isn't the server's own: there a request's url is the site's
  dev: boolean
}

// the virtual module md()'s plugin answers for the runtime's import
export const BUILD_MODULE = 'virtual:affordances-md/tanstack-start'
