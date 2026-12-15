// the module the integration gives the middleware, in the tests (see vitest.config.ts): one a test sets before it
// imports the middleware
import type { Manifest } from '@affordances/core'

export const manifest: Manifest = { routes: {} }
export const options: {
  origin?: string | string[] | false
  site?: string
  allowedOrigins?: string[]
} = {}

export const setBuild = (given: { manifest: Manifest; options?: typeof options }) => {
  manifest.routes = given.manifest.routes
  manifest.name = given.manifest.name
  for (const key of Object.keys(options)) delete options[key as keyof typeof options]
  Object.assign(options, given.options)
}
