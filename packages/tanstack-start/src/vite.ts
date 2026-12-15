// @affordances/tanstack-start/vite: the vite plugin, listed beside tanstackStart() in vite.config.ts. it reads the
// router's generated route tree for each route file, finds the -<route>.state.ts and -<route>.actions.ts beside it,
// and writes .affordances/manifest.ts, which the middleware imports through a module of its own
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  CodegenError,
  render as renderManifest,
  routeEntry,
  type RouteEntry,
} from '@affordances/core/codegen'
import { patterns, treeRoutes } from './routes.ts'

export { CodegenError, type RouteEntry }

export type AffordancesPluginOptions = {
  // the site's name in /.well-known/affordances.json
  name?: string
  // the route tree TanStack Router generates, from the project root: tsr.config.json's generatedRouteTree, or
  // src/routeTree.gen.ts
  routeTree?: string
}

const MODULE = 'virtual:affordances/tanstack-start'
const RESOLVED = `\0${MODULE}`
const sources = ['.ts', '.tsx', '.js', '.jsx']
// a route's own files: -cart.state.ts beside cart.tsx. the - is the router's ignore prefix, so it never takes them
// for routes
const ADJACENT = /(^|[\\/])-[^\\/]+\.(state|actions)\.[jt]sx?$/

// where the router writes its tree: the option, tsr.config.json's, or the router's default
export const routeTreeOf = (root: string, given?: string) => {
  if (given) return path.resolve(root, given)
  try {
    const config = JSON.parse(readFileSync(path.join(root, 'tsr.config.json'), 'utf8')) as {
      generatedRouteTree?: unknown
    }
    if (typeof config.generatedRouteTree === 'string')
      return path.resolve(root, config.generatedRouteTree)
  } catch {
    // no tsr.config.json, or none that says
  }
  return path.join(root, 'src', 'routeTree.gen.ts')
}

const findFile = (dir: string, base: string) =>
  sources.map((ext) => path.join(dir, base + ext)).find((file) => existsSync(file))

// each route with a state or actions file beside it, as many entries as patterns its path stands for. a tree that
// isn't there yet (the router writes it as vite starts) has none
export const scan = (root: string, treeFile: string): RouteEntry[] => {
  if (!existsSync(treeFile)) return []
  const entries = new Map<string, RouteEntry>()
  for (const { file, fullPath } of treeRoutes(treeFile, readFileSync(treeFile, 'utf8'))) {
    const dir = path.dirname(file)
    const base = path.basename(file)
    const state = findFile(dir, `-${base}.state`)
    const actions = findFile(dir, `-${base}.actions`)
    if (!state && !actions) continue
    for (const route of patterns(fullPath)) {
      if (entries.has(route))
        throw new CodegenError(`${file}: another route file's graph is on ${route} already`)
      entries.set(route, routeEntry(root, route, { state, actions }))
    }
  }
  return [...entries.values()].toSorted((a, b) => a.route.localeCompare(b.route))
}

export const render = (entries: RouteEntry[], options: { name?: string } = {}) =>
  renderManifest(entries, {
    name: options.name,
    source: 'routes/**/-<route>.{state,actions}.ts',
    generator: '@affordances/tanstack-start',
    types: '@affordances/tanstack-start',
  })

// writes .affordances/manifest.ts only when it changed, so watchers don't loop
export const generate = (root: string, treeFile: string, options: { name?: string } = {}) => {
  const entries = scan(root, treeFile)
  const out = path.join(root, '.affordances', 'manifest.ts')
  const code = render(entries, options)
  mkdirSync(path.dirname(out), { recursive: true })
  if (!existsSync(out) || readFileSync(out, 'utf8') !== code) writeFileSync(out, code)
  return out
}

// the slice of vite's plugin api this uses, so the package needs no vite of its own to type it
type Config = { root: string }
type EnvironmentConfig = { resolve?: { noExternal?: unknown } }
type Watcher = {
  on: (event: 'add' | 'change' | 'unlink', listener: (file: string) => void) => void
}
type DevServer = { watcher: Watcher }
export type AffordancesPlugin = {
  name: string
  configResolved: (config: Config) => void
  buildStart: () => void
  configureServer: (server: DevServer) => void
  configEnvironment: (name: string, config: EnvironmentConfig) => EnvironmentConfig | undefined
  resolveId: (id: string) => string | undefined
  load: (id: string) => string | undefined
}

// vite.config.ts: plugins: [tanstackStart(), affordances({ name: 'Store' }), viteReact()]
export const affordances = (options: AffordancesPluginOptions = {}): AffordancesPlugin => {
  let root = process.cwd()
  let treeFile = ''
  let manifest = ''
  const write = () => {
    manifest = generate(root, treeFile, options)
  }
  // dev: a route's state or actions file added, changed or removed, or a new route tree, writes the manifest again
  const changed = (file: string) => {
    if (ADJACENT.test(file) || path.resolve(file) === treeFile) write()
  }
  return {
    name: 'affordances',
    configResolved: (config) => {
      root = config.root
      treeFile = routeTreeOf(root, options.routeTree)
    },
    buildStart: write,
    configureServer: ({ watcher }) => {
      for (const event of ['add', 'change', 'unlink'] as const) watcher.on(event, changed)
    },
    // the server's copy goes through vite, so it can import this module; the browser never imports it
    configEnvironment: (name) =>
      name === 'client' ? undefined : { resolve: { noExternal: ['@affordances/tanstack-start'] } },
    resolveId: (id) => (id === MODULE ? RESOLVED : undefined),
    load: (id) =>
      id === RESOLVED ? `export { manifest } from ${JSON.stringify(manifest)}` : undefined,
  }
}
