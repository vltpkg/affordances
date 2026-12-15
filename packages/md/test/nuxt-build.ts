// the module md's nuxt module gives nitro, in the tests (see vitest.config.ts): one a test sets
import type { Build } from '../src/nuxt/build.ts'

export const build: Build = {
  pages: [],
  handlers: [],
  public: [],
  literal: [],
  aliases: [],
  exclude: [],
  link: true,
}

// nitro's runtime config (nitropack/runtime in the tests), as much of it as md reads
export const runtimeConfig: { public: { siteUrl?: string } } = { public: {} }
export const useRuntimeConfig = () => runtimeConfig

export const setBuild = (given: Partial<Build>) => {
  Object.assign(build, {
    pages: [],
    handlers: [],
    public: [],
    literal: [],
    aliases: [],
    exclude: [],
    link: true,
    site: undefined,
    ...given,
  })
}
