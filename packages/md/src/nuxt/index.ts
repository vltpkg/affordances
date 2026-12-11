// @affordances/md/nuxt: md on Nuxt, as a module: modules: ['@affordances/md/nuxt'] in nuxt.config, or with options,
// [['@affordances/md/nuxt', { exclude: ['/admin/**'] }]]. it adds server middleware that answers a page's markdown at
// the page's own url, rendered in process, and a nitro plugin that gives each page's html its Link and a <link
// rel="alternate">. a prerendered page's twin is prerendered beside it, and gets its Link from a route rule. llms.txt
// and llms-full.txt are the app's own server routes, from @affordances/md/nuxt/server
import { hasTwin, LINK, type MdRoutes } from '../server/rules.ts'
import { mdPath } from '../path.ts'
import { checkAliases, scanPublic, sourceRegex } from '../next/routes.ts'
import { appHandlers, appPages, type Build, BUILD_MODULE, type NuxtPage } from './build.ts'

export type { NuxtPage } from './build.ts'

export type MdOptions = {
  // Link: </x.md>; rel="alternate"; type="text/markdown" on each page, and a <link rel="alternate"> in every page's
  // head, so agents can find the markdown
  link?: boolean
  // routes whose pages' own urls may end in .md, as path sources (['/package/:name'])
  literalMd?: string[]
  // public url shapes the app rewrites onto its routes, source → the route url it renders
  aliases?: Record<string, string>
  // urls md leaves alone, as path sources (['/admin/:path*']): no twin, no Link, no entry in llms.txt or llms-full.txt
  exclude?: string[]
  // the site's url ('https://shop.example'), for the twins of prerendered pages: nitro prerenders at localhost, so
  // without it their links name localhost
  site?: string
}

// the slice of nuxt's module api md uses, so the package needs no nuxt of its own to type it
export type RouteRule = { prerender?: boolean; headers?: Record<string, string> }
export type NitroConfig = {
  externals?: { inline?: (string | RegExp)[] }
  virtual?: Record<string, string | (() => string)>
  plugins?: string[]
  prerender?: { routes?: string[] }
  routeRules?: Record<string, RouteRule>
}
export type Nitro = {
  options: { handlers: { route?: string; middleware?: boolean }[] }
  scannedHandlers: { route?: string; middleware?: boolean }[]
  hooks: { hook: (name: 'prerender:routes', run: (routes: Set<string>) => void) => void }
}
// the slice of nuxt's module api md uses (its options and hooks), as its module receives it
export type Nuxt = {
  options: {
    rootDir: string
    dir: { public: string }
    serverHandlers: { handler: string; middleware?: boolean }[]
    routeRules?: Record<string, RouteRule>
    nitro: NitroConfig
    runtimeConfig: { public?: Record<string, unknown> }
  }
  hook(name: 'pages:resolved', run: (pages: NuxtPage[]) => void): void
  hook(name: 'nitro:config', run: (config: NitroConfig) => void): void
  hook(name: 'nitro:init', run: (nitro: Nitro) => void): void
}
// md's own server files, as paths beside this one in dist: nitro reads a bare specifier that starts with @ as nuxt's
// @ alias for the app's source directory
const own = (entry: string) =>
  process.getBuiltinModule('node:url').fileURLToPath(new URL(`./nuxt-${entry}.js`, import.meta.url))

export type MdModule = ((options: MdOptions, nuxt: Nuxt) => void) & {
  getMeta: () => { name: string; configKey: string }
}

// nuxt.config: modules: ['@affordances/md/nuxt']
const md: MdModule = Object.assign(
  ({ link = true, literalMd = [], aliases = {}, exclude = [], site }: MdOptions, nuxt: Nuxt) => {
    // a source the rules can't read throws here, when nuxt loads its config, not on the first request
    for (const source of [...literalMd, ...exclude]) sourceRegex(source)
    checkAliases(aliases, [])
    const path = process.getBuiltinModule('node:path')
    const { rootDir } = nuxt.options
    const files = scanPublic(
      rootDir,
      path.relative(rootDir, path.resolve(rootDir, nuxt.options.dir.public)),
    )
    let pages: string[] = []
    let nitro: Nitro | undefined
    const build = (): Build => ({
      pages,
      handlers: appHandlers([
        ...(nitro?.scannedHandlers ?? []),
        ...(nitro?.options.handlers ?? []),
      ]),
      public: files,
      literal: literalMd,
      aliases: Object.entries(aliases),
      exclude,
      link,
      site,
    })
    const routes = (given = pages): MdRoutes => ({ ...build(), pages: given })
    // nuxt reads NUXT_PUBLIC_SITE_URL only into a key the config declares: declared here, empty unless the app sets it,
    // so the variable alone names the site md's links use (as @affordances/nuxt does for its origin)
    nuxt.options.runtimeConfig.public ??= {}
    nuxt.options.runtimeConfig.public.siteUrl ??= ''
    // after the app's own server middleware, so a gate there runs first, for the page and its twin alike
    nuxt.options.serverHandlers.push({ middleware: true, handler: own('middleware') })
    nuxt.hook('pages:resolved', (resolved) => {
      pages = appPages(resolved)
    })
    // a prerendered page's html is a file nitro serves before any middleware: its Link comes from a route rule,
    // which nitro applies to the file too (and writes into _headers on cloudflare). a rule for a pattern can't
    // name its pages' twins, so only a page's own rule gets one
    for (const [route, rule] of Object.entries(nuxt.options.routeRules ?? {})) {
      if (!link || !rule.prerender || /[*:]/.test(route) || !hasTwin(routes([route]), route))
        continue
      rule.headers = { ...rule.headers, link: `<${mdPath(route)}>; ${LINK}` }
    }
    nuxt.hook('nitro:config', (config) => {
      // md's server code imports the module below, so nitro bundles md rather than leaving it in node_modules
      config.externals = {
        ...config.externals,
        inline: [...(config.externals?.inline ?? []), '@affordances/md'],
      }
      // asked for when nitro bundles the server, once the pages and server routes are known
      config.virtual = {
        ...config.virtual,
        [BUILD_MODULE]: () => `export const build = ${JSON.stringify(build())}`,
      }
      config.plugins = [...(config.plugins ?? []), own('plugin')]
    })
    nuxt.hook('nitro:init', (initialized) => {
      nitro = initialized
      // each prerendered page's twin is prerendered too: md's middleware answers it, from the page rendered in
      // process, and nitro writes it beside the page's html
      nitro.hooks.hook('prerender:routes', (prerendered) => {
        const twins = [...prerendered].filter((route) => hasTwin(routes(), route)).map(mdPath)
        for (const twin of twins) prerendered.add(twin)
        if (twins.length && !site)
          console.warn(
            "[@affordances/md] the twins of prerendered pages link relative to the site, since it has no url: give md's module the site's url ({ site: 'https://shop.example' }).",
          )
      })
    })
  },
  { getMeta: () => ({ name: '@affordances/md', configKey: 'md' }) },
)

export default md
