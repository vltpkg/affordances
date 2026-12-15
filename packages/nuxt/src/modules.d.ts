// the module the nuxt module gives nitro, for the server code's import
declare module '#affordances/nuxt' {
  export const pages: {
    patterns: string[]
    state?: Record<string, unknown>
    actions?: Record<string, unknown>
  }[]
  export const build: import('./build.ts').Build
}
// nitro's runtime config, as much of it as the middleware reads
declare module 'nitropack/runtime' {
  export const useRuntimeConfig: (event?: unknown) => { public?: { siteUrl?: unknown } }
}
// nuxt's own composables, as much of them as usePageState uses
declare module '#app' {
  export const useRoute: () => { path: string; fullPath: string }
  export const useFetch: <T>(
    url: () => string,
    options: { headers: Record<string, string>; key: () => string; watch?: unknown[] },
  ) => { data: { value: T | undefined }; error: { value: unknown }; refresh: () => Promise<void> }
  export const refreshNuxtData: (key?: string | string[]) => Promise<void>
}
