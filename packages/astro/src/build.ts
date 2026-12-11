// the integration's build-time half: astro's routes, the graph files beside its pages, and the manifest module the
// middleware imports. runs in node, at config and build time
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  CodegenError,
  render as renderManifest,
  routeEntry,
  type RouteEntry,
} from '@affordances/core/codegen'

export { CodegenError, type RouteEntry }

// a route as astro:routes:resolved gives it, as much of it as this reads
export type AstroRoute = {
  pattern: string
  entrypoint: string
  type: string
  origin: string
  isPrerendered: boolean
}

const sources = ['.ts', '.js']
// a page's own files: _cart.state.ts beside cart.astro. astro never routes a file whose name starts with _, so the
// files are never endpoints, and each carries its page's file name, so two pages in one directory never share one
export const ADJACENT = /(^|[\\/])_[^\\/]+\.(state|actions)\.[jt]s$/

const findFile = (dir: string, base: string) =>
  sources.map((ext) => path.join(dir, base + ext)).find((file) => existsSync(file))

// an astro route pattern in next's syntax, which core's routes are written in: astro's [...rest] also matches no
// segment at all, so it's next's optional [[...rest]]
export const nextRoute = (pattern: string) => pattern.replace(/\[\.\.\.(\w+)\]/g, '[[...$1]]')

// each page of the app's own with a state or actions file beside it. a prerendered one can't have a graph: its url is
// a file the host serves before any code runs, so the build stops and says what to change
export const scan = (root: string, routes: AstroRoute[]): RouteEntry[] => {
  const entries = new Map<string, RouteEntry>()
  for (const route of routes) {
    if (route.origin !== 'project' || route.type !== 'page') continue
    const file = path.resolve(root, route.entrypoint)
    const dir = path.dirname(file)
    const base = path.basename(file).replace(/\.[^.]+$/, '')
    const state = findFile(dir, `_${base}.state`)
    const actions = findFile(dir, `_${base}.actions`)
    if (!state && !actions) continue
    if (route.isPrerendered)
      throw new CodegenError(
        `${route.entrypoint} prerenders, so its graph (${path.relative(root, (state ?? actions)!)}) would never be served: a prerendered page is a file the host serves before any code runs. Add export const prerender = false to the page.`,
      )
    const pattern = nextRoute(route.pattern)
    if (entries.has(pattern))
      throw new CodegenError(`${route.entrypoint}: another page's graph is on ${pattern} already`)
    entries.set(pattern, routeEntry(root, pattern, { state, actions }))
  }
  return [...entries.values()].toSorted((a, b) => a.route.localeCompare(b.route))
}

export const render = (entries: RouteEntry[], options: { name?: string } = {}) =>
  renderManifest(entries, {
    name: options.name,
    source: 'src/pages/**/_<page>.{state,actions}.ts',
    generator: '@affordances/astro',
    types: '@affordances/astro',
  })

// writes .affordances/manifest.ts only when it changed, so watchers don't loop
export const generate = (root: string, routes: AstroRoute[], options: { name?: string } = {}) => {
  const out = path.join(root, '.affordances', 'manifest.ts')
  const code = render(scan(root, routes), options)
  mkdirSync(path.dirname(out), { recursive: true })
  if (!existsSync(out) || readFileSync(out, 'utf8') !== code) writeFileSync(out, code)
  return out
}
