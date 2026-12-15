// virtual:affordances-md/astro in the tests (see vitest.config.ts): what md()'s integration would generate, which a
// test sets
import type { Build } from '../src/astro-integration/build.ts'

export const build: Build = {
  pages: [],
  handlers: [],
  public: [],
  literal: [],
  aliases: [],
  exclude: [],
  link: true,
  prerendered: [],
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
    prerendered: [],
    ...given,
  })
}
