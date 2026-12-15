// the module md's nuxt module gives nitro, for the server code's import
declare module '#affordances-md/nuxt' {
  export const build: import('./build.ts').Build
}
// nitro replaces import.meta.dev in the server it bundles
interface ImportMeta {
  readonly dev?: boolean
}
// nitro's runtime config, as much of it as md reads
declare module 'nitropack/runtime' {
  export const useRuntimeConfig: (event?: unknown) => { public?: { siteUrl?: unknown } }
}
