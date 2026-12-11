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
