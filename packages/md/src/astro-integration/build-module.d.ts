// what md()'s integration generates for the app's middleware: its routes and md()'s options. typed here for the
// package's own build, before an app exists
declare module 'virtual:affordances-md/astro' {
  export const build: import('./build.ts').Build
}

// vite's import.meta.env, as much as the middleware reads: md is noExternal on the server, so vite replaces it at build
interface ImportMeta {
  readonly env: { readonly DEV: boolean }
}
