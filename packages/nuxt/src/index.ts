// @affordances/nuxt: Affordances on Nuxt, as a module: modules: [['@affordances/nuxt', { name: 'Acme Store' }]] in
// nuxt.config, and no other line. it finds each page's graph files beside its .vue (cart.state.server.ts,
// cart.actions.server.ts), keeps them out of nuxt's routes and the client's bundle, and adds server middleware that
// answers each page's graph and its action calls at the page's own url, and a nitro plugin that gives the page's html
// its Link. the app's graph files use @affordances/nuxt/runtime; its pages read their state with usePageState()
import { compile, match } from '@affordances/core'
import {
  type Build,
  BUILD_MODULE,
  GRAPH_IMPORT,
  type GraphPage,
  graphPages,
  moduleCode,
  type NuxtPage,
  withoutGraphFiles,
} from './build.ts'

export type AffordancesModuleOptions = {
  // the site's name in /.well-known/affordances.json
  name?: string
  // the site's own origin, which a page's own call (ui mode) must come from: by default AFFORDANCES_ORIGIN, then
  // runtimeConfig.public.siteUrl (NUXT_PUBLIC_SITE_URL), each compared with Origin only; else the request's url (the
  // Host header). false skips both, for a preview whose url changes
  origin?: string | string[] | false
  // origins besides the site's own that may make cookie-authenticated agent calls. they never admit ui mode
  allowedOrigins?: string[]
}

// the slice of nuxt's module api the module uses, so the package needs no nuxt of its own to type it
type RouteRule = { prerender?: boolean }
type NitroConfig = {
  externals?: { inline?: (string | RegExp)[] }
  virtual?: Record<string, string | (() => string)>
  plugins?: string[]
}
type Nitro = {
  hooks: { hook: (name: 'prerender:routes', run: (routes: Set<string>) => void) => void }
}
type VitePlugin = {
  name: string
  enforce?: 'pre'
  resolveId?: (
    this: { environment?: { name: string }; error: (message: string) => never },
    id: string,
    importer: string | undefined,
    options?: { ssr?: boolean },
  ) => void
}
type Import = { name: string; from: string }
type Nuxt = {
  options: {
    rootDir: string
    serverHandlers: { handler: string; middleware?: boolean }[]
    routeRules?: Record<string, RouteRule>
    build: { transpile: (string | RegExp)[] }
    runtimeConfig: { public?: Record<string, unknown> }
    vite: { plugins?: unknown[] }
  }
  hook(name: 'pages:extend', run: (pages: NuxtPage[]) => void): void
  hook(name: 'pages:resolved', run: (pages: NuxtPage[]) => void): void
  hook(name: 'imports:extend', run: (imports: Import[]) => void): void
  hook(name: 'nitro:config', run: (config: NitroConfig) => void): void
  hook(name: 'nitro:init', run: (nitro: Nitro) => void): void
}
// the package's own server files, as paths beside this one in dist
const own = (entry: string) =>
  process.getBuiltinModule('node:url').fileURLToPath(new URL(`./${entry}.js`, import.meta.url))

// a client module that imports a graph file fails the build, naming the importer: a graph file's run, and whatever it
// imports (the store, secrets), is server code
export const clientGuard = (): VitePlugin => ({
  name: 'affordances:graph-files-stay-on-the-server',
  enforce: 'pre',
  resolveId(id, importer, options) {
    const client = this.environment ? this.environment.name === 'client' : !options?.ssr
    if (!client || !importer || !GRAPH_IMPORT.test(id.split('?')[0]!)) return
    this.error(
      `[affordances] ${importer} imports ${id}, a page's graph file, into the client's bundle. Graph files run on the server only: read a page's state with usePageState(), and call its actions through @affordances/vue.`,
    )
  },
})

// a prerendered page with a graph is a file nitro serves before any middleware, so its graph would never answer
export const checkPrerendered = (routes: Iterable<string>, pages: GraphPage[]) => {
  const compiled = pages.flatMap((page) =>
    page.patterns.map((pattern) => ({ page, route: compile(pattern) })),
  )
  for (const route of routes) {
    const hit = compiled.find((entry) => match(entry.route, route))
    if (hit)
      throw new Error(
        `[affordances] ${route} is prerendered, and its page (${hit.page.state ?? hit.page.actions}) has a graph, which only a page rendered on demand can answer. Drop its prerender rule (routeRules: { '${route}': { prerender: false } }), or move its graph files.`,
      )
  }
}

// runtimeConfig.public.siteUrl, declared (empty) where the app didn't, so NUXT_PUBLIC_SITE_URL sets it as the server runs
export const declareSiteUrl = (runtimeConfig: { public?: Record<string, unknown> }) => {
  runtimeConfig.public ??= {}
  runtimeConfig.public.siteUrl ??= ''
}

export type AffordancesModule = ((options: AffordancesModuleOptions, nuxt: Nuxt) => void) & {
  getMeta: () => { name: string; configKey: string }
}

const affordances: AffordancesModule = Object.assign(
  ({ name, origin, allowedOrigins }: AffordancesModuleOptions, nuxt: Nuxt) => {
    const { existsSync } = process.getBuiltinModule('node:fs')
    let pages: GraphPage[] = []
    const build: Build = {
      ...(name && { name }),
      ...(origin !== undefined && { origin }),
      ...(allowedOrigins && { allowedOrigins }),
    }
    // nuxt reads NUXT_PUBLIC_SITE_URL only into a key the config declares: declared here, empty unless the app or the
    // site-config convention sets it, so the variable alone names the site
    declareSiteUrl(nuxt.options.runtimeConfig)
    nuxt.hook('pages:extend', (scanned) => {
      withoutGraphFiles(scanned)
    })
    nuxt.hook('pages:resolved', (resolved) => {
      pages = graphPages(resolved, existsSync)
    })
    // after the app's own server middleware, so a gate there runs first
    nuxt.options.serverHandlers.push({ middleware: true, handler: own('middleware') })
    // usePageState() for the app's pages, from nuxt's own composables, so it goes through nuxt's build
    nuxt.options.build.transpile.push('@affordances/nuxt')
    nuxt.hook('imports:extend', (imports) => {
      imports.push(
        { name: 'usePageState', from: own('page-state') },
        { name: 'refreshPageState', from: own('page-state') },
      )
    })
    nuxt.options.vite.plugins = [...(nuxt.options.vite.plugins ?? []), clientGuard()]
    nuxt.hook('nitro:config', (config) => {
      // the package's server code imports the module below, so nitro bundles it rather than leaving it in node_modules
      config.externals = {
        ...config.externals,
        inline: [...(config.externals?.inline ?? []), '@affordances/nuxt'],
      }
      // asked for when nitro bundles the server, once the pages are known
      config.virtual = { ...config.virtual, [BUILD_MODULE]: () => moduleCode(pages, build) }
      config.plugins = [...(config.plugins ?? []), own('plugin')]
    })
    nuxt.hook('nitro:init', (nitro) => {
      nitro.hooks.hook('prerender:routes', (routes) => checkPrerendered(routes, pages))
    })
  },
  { getMeta: () => ({ name: '@affordances/nuxt', configKey: 'affordances' }) },
)

export default affordances
export { type Build, graphPages, moduleCode, patterns, withoutGraphFiles } from './build.ts'
