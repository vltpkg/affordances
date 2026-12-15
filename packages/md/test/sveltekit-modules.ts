// the modules md/sveltekit imports, in the tests (see vitest.config.ts): md()'s build, kit's $app/manifest and
// $app/env, as one module a test sets
import type { Build } from '../src/sveltekit/build.ts'

export const build: Build = { public: [], literal: [], aliases: [], exclude: [], link: true }
export const routes: { id: string; page: boolean; endpoint: boolean }[] = []
export const prerendered: { path: string }[] = []
export let building = false
export let dev = false

export const setKit = (given: {
  build?: Partial<Build>
  routes?: typeof routes
  prerendered?: typeof prerendered
  building?: boolean
  dev?: boolean
}) => {
  Object.assign(build, {
    public: [],
    literal: [],
    aliases: [],
    exclude: [],
    link: true,
    ...given.build,
  })
  routes.splice(0, routes.length, ...(given.routes ?? []))
  prerendered.splice(0, prerendered.length, ...(given.prerendered ?? []))
  building = given.building ?? false
  dev = given.dev ?? false
}
