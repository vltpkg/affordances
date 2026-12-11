// @affordances/sveltekit/vite: the vite plugin, beside sveltekit() in vite.config.ts. it gives the handle a module of
// the graph files in src/routes (an eager import.meta.glob of each folder's state.server.ts and actions.server.ts) and
// kit's paths.origin, and stops the build when a page with a graph prerenders. it runs in node, at config and build
// time; the server bundle gets only the glob
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { GLOB } from './routes.ts'

export type AffordancesPluginOptions = {
  // the site's name in /.well-known/affordances.json
  name?: string
}

const MODULE = 'virtual:affordances/sveltekit'
// the define kit gives its own server code paths.origin through (its csrf check reads the same value)
const KIT_PATHS_ORIGIN = '__SVELTEKIT_PATHS_ORIGIN__'
const RESOLVED = `\0${MODULE}`
const GRAPH_FILE = /^(state|actions)\.server\.[jt]s$/
// a page or layout that prerenders: export const prerender = true (or 'auto', which prerenders where it can)
const PRERENDERS = /export\s+const\s+prerender\s*=\s*(true|['"]auto['"])/

// each folder under src/routes with a graph file, as the path from src/routes
const graphFolders = (routes: string, at = ''): string[] => {
  const dir = path.join(routes, at)
  if (!existsSync(dir)) return []
  const entries = readdirSync(dir, { withFileTypes: true })
  const here = entries.some((entry) => entry.isFile() && GRAPH_FILE.test(entry.name)) ? [at] : []
  return [
    ...here,
    ...entries
      .filter((entry) => entry.isDirectory())
      .flatMap((entry) => graphFolders(routes, path.join(at, entry.name))),
  ]
}

// whether one of these files in dir says it prerenders
const says = (dir: string, names: string[]) =>
  names.some((name) => {
    const file = path.join(dir, name)
    return existsSync(file) && PRERENDERS.test(readFileSync(file, 'utf8'))
  })
// whether a route prerenders: its own +page.ts or +page.server.ts, or a +layout above it, says so
export const prerenders = (routes: string, folder: string) => {
  const dirs = ['', ...folder.split(path.sep).filter(Boolean)].map((_, i, all) =>
    path.join(routes, ...all.slice(1, i + 1)),
  )
  const layouts = ['+layout.ts', '+layout.js', '+layout.server.ts', '+layout.server.js']
  const pages = ['+page.ts', '+page.js', '+page.server.ts', '+page.server.js']
  return says(dirs.at(-1)!, pages) || dirs.some((dir) => says(dir, layouts))
}

// a page with a graph that prerenders would never be served: a prerendered page is a file the host serves before any
// code runs. the build stops and says what to change
export const checkPrerendered = (root: string) => {
  const routes = path.join(root, 'src', 'routes')
  for (const folder of graphFolders(routes)) {
    if (!prerenders(routes, folder)) continue
    const at = path.posix.join('src/routes', folder.split(path.sep).join('/'))
    throw new Error(
      `@affordances/sveltekit: ${at} prerenders, so its graph (state.server.ts, actions.server.ts) would never be served: a prerendered page is a file the host serves before any code runs. Add export const prerender = false to ${at}/+page.ts.`,
    )
  }
}

// the slice of vite's plugin api this uses, so the package needs no vite of its own to type it
type Config = { root: string; define?: Record<string, unknown> }
export type AffordancesPlugin = {
  name: string
  config: () => { ssr: { noExternal: string[] } }
  configResolved: (config: Config) => void
  buildStart: () => void
  resolveId: (id: string) => string | undefined
  load: (id: string) => string | undefined
}

// vite.config.ts: plugins: [sveltekit({ … }), affordances({ name: 'Store' })]
export const affordances = ({ name }: AffordancesPluginOptions = {}): AffordancesPlugin => {
  let root = process.cwd()
  let pathsOrigin: string | undefined
  return {
    name: '@affordances/sveltekit',
    // the handle imports kit's $app modules and this one, so the server's copy goes through vite
    config: () => ({ ssr: { noExternal: ['@affordances/sveltekit'] } }),
    configResolved: (config) => {
      root = config.root
      const defined = config.define?.[KIT_PATHS_ORIGIN]
      try {
        const value = typeof defined === 'string' ? JSON.parse(defined) : undefined
        pathsOrigin = typeof value === 'string' ? value : undefined
      } catch {
        pathsOrigin = undefined
      }
    },
    buildStart: () => checkPrerendered(root),
    resolveId: (id) => (id === MODULE ? RESOLVED : undefined),
    load: (id) =>
      id === RESOLVED
        ? `export const modules = import.meta.glob(${JSON.stringify(GLOB)}, { eager: true })\nexport const build = ${JSON.stringify({ ...(name && { name }), ...(pathsOrigin && { pathsOrigin }) })}`
        : undefined,
  }
}
