// kit's $app/server and the plugin's module, in the tests (see vitest.config.ts): one module a test sets
type Cookies = { set: (name: string, value: string, options: { path: string }) => void }
let current: { request: Request; cookies: Cookies } | undefined
export const getRequestEvent = () => {
  if (!current) throw new Error('no request event')
  return current
}
// kit's getRequestEvent holds the event for the whole request, async work included
export const withEvent = async <T>(
  event: { request: Request; cookies?: Cookies },
  run: () => T | Promise<T>,
) => {
  current = { cookies: { set: () => {} }, ...event }
  try {
    return await run()
  } finally {
    current = undefined
  }
}
export const modules: Record<string, Record<string, unknown>> = {}
export const build: { name?: string; pathsOrigin?: string } = {}
export const setKit = (given: { modules: typeof modules; build?: typeof build }) => {
  for (const key of Object.keys(modules)) delete modules[key]
  Object.assign(modules, given.modules)
  for (const key of Object.keys(build)) delete build[key as keyof typeof build]
  Object.assign(build, given.build)
}
