// virtual:affordances-md/tanstack-start in the tests (see vitest.config.ts): the route tree and md()'s options, which
// a test sets
import type { Build } from '../src/tanstack-start/build.ts'
import type { RouteNode } from '../src/tanstack-start/routes.ts'

export let routeTree: RouteNode = {}
// dev, unless a test says otherwise: there a request's url is vite's own, which md links on
export let build: Build = {
  public: [],
  literal: [],
  aliases: [],
  exclude: [],
  link: true,
  dev: true,
}

export const setBuild = (tree: RouteNode, given: Partial<Build> = {}) => {
  routeTree = tree
  build = { public: [], literal: [], aliases: [], exclude: [], link: true, dev: true, ...given }
}
