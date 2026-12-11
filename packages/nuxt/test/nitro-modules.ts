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
