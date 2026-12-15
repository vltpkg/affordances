// @affordances/md/astro: md on Astro, as an integration: integrations: [md()] in astro.config. on an on-demand page,
// its middleware answers the page's markdown at the page's own url and gives the page its Link. a prerendered page
// (astro's default) never reaches a server, so at build md writes its twin as a file beside its html, puts a <link
// rel="alternate"> to it in the page's head, and writes llms.txt and llms-full.txt
import {
  createLlmsFullHandler,
  createLlmsTxtHandler,
  type LlmsFullOptions,
  type LlmsTxtOptions,
  renderToFile,
} from '../server/handler.ts'
import { hasTwin, LINK, type MdRoutes } from '../server/rules.ts'
import { mdPath } from '../path.ts'
import { checkAliases, scanPublic, sourceRegex } from '../next/routes.ts'
import { appRoutes, type AstroRoute, type Build, BUILD_MODULE } from './build.ts'

export type MdOptions = {
  // Link: </x.md>; rel="alternate"; type="text/markdown" on each on-demand page, and the same <link> in the head of
  // each prerendered one, so agents can find the markdown
  link?: boolean
  // routes whose pages' own urls may end in .md, as path sources (['/package/:name'])
  literalMd?: string[]
  // public url shapes the app rewrites onto its routes, source → the route url it renders
  aliases?: Record<string, string>
  // urls md leaves alone, as path sources (['/admin/:path*']): no twin, no Link, no entry in llms.txt or llms-full.txt
  exclude?: string[]
  // llms.txt and llms-full.txt, written at build from the twins, with the handlers' options; false writes neither.
  // they need the site's url, astro.config's site, for their links
  llms?: false | { txt?: LlmsTxtOptions; full?: LlmsFullOptions }
}

// the slice of astro's integration api md() uses, so the package needs no astro of its own to type it
type Logger = { warn: (message: string) => void; info: (message: string) => void }
type Config = { root: URL; publicDir: URL; site?: string | URL }
type Hooks = {
  'astro:config:setup': (options: {
    config: Config
    addMiddleware: (middleware: { entrypoint: string; order: 'pre' | 'post' }) => void
    injectRoute: (route: { pattern: string; entrypoint: string; prerender?: boolean }) => void
    updateConfig: (config: { vite: unknown }) => void
  }) => void
  'astro:routes:resolved': (options: { routes: AstroRoute[] }) => void
  'astro:server:setup': (options: { server: DevServer }) => void
  'astro:build:generated': (options: { routeToHeaders?: Map<string, { headers: Headers }> }) => void
  'astro:build:done': (options: {
    dir: URL
    pages: { pathname: string }[]
    logger: Logger
  }) => Promise<void>
}
type DevServer = {
  moduleGraph: { getModuleById: (id: string) => unknown; invalidateModule: (module: never) => void }
}
export type MdIntegration = {
  name: string
  // astro calls these, not an app, so the api docs leave them out
  /** @hidden */
  hooks: Hooks
}

const RESOLVED = `\0${BUILD_MODULE}`

// the origin a twin is written at when the site has none: reserved, so nothing on a page names it, and taken out of
// the markdown afterwards
const NO_ORIGIN = 'https://no-origin.invalid'

// a url's twin path as a file under the build's client directory
const fileOf = (dir: URL, path: string) => new URL(`.${path}`, dir)

// the html astro wrote for a prerendered page: <page>/index.html (build.format 'directory') or <page>.html ('file')
const htmlOf = async (dir: URL, pathname: string) => {
  const fs = process.getBuiltinModule('node:fs/promises')
  const clean = pathname.replace(/\/$/, '')
  for (const candidate of clean ? [`${clean}/index.html`, `${clean}.html`] : ['index.html']) {
    const file = new URL(candidate, dir)
    try {
      return { file, html: await fs.readFile(file, 'utf8') }
    } catch {
      // the other format
    }
  }
  return undefined
}

// the <link> a prerendered page's head gets, once: a rebuild writes the html afresh, and a page that has it already
// keeps the one
const withAlternate = (html: string, twin: string) => {
  const tag = `<link rel="alternate" type="text/markdown" href="${twin}">`
  if (html.includes(tag) || !html.includes('</head>')) return html
  return html.replace('</head>', `${tag}</head>`)
}

// astro.config: integrations: [md()]
export const md = ({
  link = true,
  literalMd = [],
  aliases = {},
  exclude = [],
  llms = {},
}: MdOptions = {}): MdIntegration => {
  // a source the rules can't read throws here, when astro loads its config, not on the first request
  for (const source of [...literalMd, ...exclude]) sourceRegex(source)
  checkAliases(aliases, [])
  let found: ReturnType<typeof appRoutes> = { pages: [], handlers: [], prerendered: [] }
  let files: string[] = []
  let site: string | undefined
  let dev: DevServer | undefined
  const build = (): Build => ({
    ...found,
    public: files,
    literal: literalMd,
    aliases: Object.entries(aliases),
    exclude,
    link,
    ...(site && { site: new URL(site).origin }),
  })
  const routes = (): MdRoutes => {
    const { pages, handlers, public: entries, literal, aliases: aliased } = build()
    return { pages, handlers, public: entries, literal, aliases: aliased, exclude }
  }
  return {
    name: '@affordances/md',
    hooks: {
      'astro:config:setup': ({ config, addMiddleware, injectRoute, updateConfig }) => {
        const url = process.getBuiltinModule('node:url')
        const path = process.getBuiltinModule('node:path')
        const publicDir = url.fileURLToPath(config.publicDir)
        files = scanPublic(path.dirname(publicDir), path.basename(publicDir))
        site = config.site && String(config.site)
        addMiddleware({ entrypoint: '@affordances/md/astro/middleware', order: 'pre' })
        // a twin url no page or file answers (/cart.md for an on-demand /cart) has no route of its own, and node serves
        // a prerendered 404 for it without running the app: this route makes it the app's, so the middleware answers it
        injectRoute({
          pattern: '/[...path].md',
          entrypoint: '@affordances/md/astro/endpoint',
          prerender: false,
        })
        updateConfig({
          vite: {
            // the server's copy of md goes through vite, so its middleware can import this module and astro's
            ssr: { noExternal: ['@affordances/md'] },
            plugins: [
              {
                name: '@affordances/md',
                resolveId: (id: string) => (id === BUILD_MODULE ? RESOLVED : undefined),
                load: (id: string) =>
                  id === RESOLVED ? `export const build = ${JSON.stringify(build())}` : undefined,
              },
            ],
          },
        })
      },
      // again under astro dev when a page is added or removed
      'astro:routes:resolved': ({ routes: resolved }) => {
        found = appRoutes(resolved)
        const stale = dev?.moduleGraph.getModuleById(RESOLVED)
        if (stale) dev!.moduleGraph.invalidateModule(stale as never)
      },
      'astro:server:setup': ({ server }) => {
        dev = server
      },
      // an adapter that serves the headers astro gives each prerendered page (adapterFeatures.staticHeaders) serves its
      // Link too. @astrojs/node 11.2 doesn't: it keeps only Content-Security-Policy from them, so there the page's
      // <link rel="alternate"> is what an agent finds
      'astro:build:generated': ({ routeToHeaders }) => {
        if (!link || !routeToHeaders) return
        for (const [pathname, { headers }] of routeToHeaders) {
          const page = pathname.replace(/(.)\/$/, '$1')
          if (hasTwin(routes(), page)) headers.append('link', `<${mdPath(page)}>; ${LINK}`)
        }
      },
      'astro:build:done': async ({ dir, pages, logger }) => {
        const fs = process.getBuiltinModule('node:fs/promises')
        const at = routes()
        // without site, a twin written at build can't know the site's origin: its links are relative to the site, never
        // a localhost of the build's
        const origin = site ?? NO_ORIGIN
        let written = 0
        for (const { pathname } of pages) {
          const page = `/${pathname}`.replace(/(.)\/$/, '$1')
          // excluded pages have no twin either
          if (!hasTwin(at, page)) continue
          const built = await htmlOf(dir, pathname)
          if (!built) continue
          const rendered = renderToFile(built.html, { url: new URL(page, origin).href, routes: at })
          if (rendered === undefined) continue
          const markdown = site ? rendered : rendered.split(NO_ORIGIN).join('')
          const twin = mdPath(page)
          await fs.writeFile(fileOf(dir, twin), markdown)
          written += 1
          if (link) await fs.writeFile(built.file, withAlternate(built.html, twin))
        }
        logger.info(`wrote ${written} markdown ${written === 1 ? 'twin' : 'twins'}`)
        if (written && !site)
          logger.warn(
            "the twins' links are relative to the site, since it has no url: set site in astro.config (site: 'https://shop.example') to name it.",
          )
        if (llms === false) return
        if (!site) {
          logger.warn(
            "no llms.txt or llms-full.txt: their links need the site's url. Set site in astro.config (site: 'https://shop.example').",
          )
          return
        }
        await writeLlms(dir, at, site, llms, logger)
      },
    },
  }
}

// llms.txt and llms-full.txt from the files the build wrote: each page's twin, its html, or a 404 for a page that
// renders on demand, which llms.txt still links and llms-full.txt leaves out. a route of the app's own at either url
// keeps it
const writeLlms = async (
  dir: URL,
  routes: MdRoutes,
  site: string,
  { txt = {}, full = {} }: { txt?: LlmsTxtOptions; full?: LlmsFullOptions },
  logger: Logger,
) => {
  const fs = process.getBuiltinModule('node:fs/promises')
  const render = async (url: URL) => {
    for (const [suffix, type] of [
      ['', 'text/markdown; charset=utf-8'],
      ['/index.html', 'text/html; charset=utf-8'],
      ['.html', 'text/html; charset=utf-8'],
    ] as const) {
      if (suffix && url.pathname.endsWith('.md')) break
      try {
        const body = await fs.readFile(fileOf(dir, url.pathname.replace(/\/$/, '') + suffix))
        return new Response(body, { headers: { 'content-type': type } })
      } catch {
        // not that file
      }
    }
    return new Response('Not Found', { status: 404, headers: { 'content-type': 'text/plain' } })
  }
  const adapter = { routes: () => routes, render, index: () => false }
  for (const [name, handler] of [
    ['/llms.txt', createLlmsTxtHandler({ ...txt, ...adapter })],
    ['/llms-full.txt', createLlmsFullHandler({ ...full, ...adapter })],
  ] as const) {
    if (routes.handlers.includes(name) || routes.pages.includes(name)) continue
    const response = await handler(new Request(new URL(name, site)))
    await fs.writeFile(fileOf(dir, name), await response.text())
    logger.info(`wrote ${name.slice(1)}`)
  }
}

export default md
