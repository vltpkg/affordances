// the module the integration gives the middleware: the app's manifest, and its options as the integration took them
declare module 'virtual:affordances/astro' {
  export const manifest: import('@affordances/core').Manifest
  export const options: {
    origin?: string | string[] | false
    site?: string
    allowedOrigins?: string[]
  }
}

// vite's import.meta.env, as much of it as the middleware reads: replaced at build
interface ImportMeta {
  readonly env: { readonly PROD: boolean }
}
