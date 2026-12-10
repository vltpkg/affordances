// what md()'s vite plugin hands the app's server at build time, besides its route tree
export type Build = {
  // public/'s entries, as publicPattern reads them
  public: string[]
  literal: string[]
  aliases: [source: string, destination: string][]
  exclude: string[]
  // the Link header on each page with a twin
  link: boolean
}

// the virtual module md()'s plugin answers for the runtime's import
export const BUILD_MODULE = 'virtual:affordances-md/tanstack-start'
