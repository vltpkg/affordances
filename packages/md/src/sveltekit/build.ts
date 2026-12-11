// what md()'s vite plugin hands the app's handle, besides kit's own route list
export type Build = {
  // static/'s entries, as publicPattern reads them
  public: string[]
  literal: string[]
  aliases: [source: string, destination: string][]
  exclude: string[]
  // the Link header and <link rel="alternate"> on each page with a twin
  link: boolean
  // kit's paths.origin, where the app set one: the origin md's links name, after AFFORDANCES_ORIGIN
  pathsOrigin?: string
}

export const BUILD_MODULE = 'virtual:affordances-md/sveltekit'
