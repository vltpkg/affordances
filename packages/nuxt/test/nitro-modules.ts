// #affordances/nuxt and nitropack/runtime in the tests (see vitest.config.ts): one module a test sets
export const pages: {
  patterns: string[]
  state?: Record<string, unknown>
  actions?: Record<string, unknown>
}[] = []
export const build: {
  name?: string
  origin?: string | string[] | false
  allowedOrigins?: string[]
} = {}
export const config: { public: { siteUrl?: string } } = { public: {} }
export const useRuntimeConfig = () => config
export const setNitro = (given: {
  pages: typeof pages
  build?: typeof build
  siteUrl?: string
}) => {
  pages.splice(0, pages.length, ...given.pages)
  for (const key of Object.keys(build)) delete build[key as keyof typeof build]
  Object.assign(build, given.build)
  config.public = given.siteUrl ? { siteUrl: given.siteUrl } : {}
}

// nuxt's composables, as much as usePageState uses: the route a test sets, and what useFetch and refreshNuxtData got
export const route = { path: '/', fullPath: '/' }
export const fetches: { url: string; key: string; headers: Record<string, string> }[] = []
export const refreshed: (string | string[] | undefined)[] = []
export const useRoute = () => route
export const useFetch = (
  url: () => string,
  options: { headers: Record<string, string>; key: () => string },
) => {
  fetches.push({ url: url(), key: options.key(), headers: options.headers })
  return {}
}
export const refreshNuxtData = async (key?: string | string[]) => {
  refreshed.push(key)
}
