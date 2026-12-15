// what md()'s vite plugin generates for the app: its route tree and md()'s options, as the runtime reads them. typed here
// for the package's own build, before an app exists
declare module 'virtual:affordances-md/tanstack-start' {
  export const routeTree: import('./routes.ts').RouteNode
  export const build: import('./build.ts').Build
}
