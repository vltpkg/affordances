// @affordances/astro: Affordances on Astro. affordances() is the integration, listed in astro.config's integrations: it
// finds each on-demand page's _<page>.state.ts and _<page>.actions.ts, and adds middleware that answers the page's graph
// and its action calls at the page's own url. createAffordances gives the app its defineAction and defineState, with
// the current request from astro's context
import {
  createAffordances as createCore,
  type AffordancesOptions as CoreOptions,
} from '@affordances/core'
import { WELL_KNOWN_PATH } from '@affordances/protocol'
import { ADJACENT, type AstroRoute, CodegenError, generate } from './build.ts'
import { context } from './context.ts'

export { AffordancesError, redirect, type Ctx, type Manifest } from '@affordances/core'
export { CodegenError, context }

export type AffordancesOptions = {
  // the site's name in /.well-known/affordances.json
  name?: string
  // the site's own origin, which a page's own call (ui mode) must come from: by default AFFORDANCES_ORIGIN, then
  // astro.config's site, then the request's url. false ignores AFFORDANCES_ORIGIN and site, for a host whose preview
  // urls change with each deploy
  origin?: string | string[] | false
  // origins besides the site's own that may make cookie-authenticated agent calls. they never admit ui mode
  allowedOrigins?: string[]
}

// the slice of astro's integration api this uses, so it's typed without astro's internals
type Config = { root: URL; site?: string | URL }
type DevServer = {
  watcher: { on: (event: 'add' | 'change' | 'unlink', listener: (file: string) => void) => void }
  moduleGraph: { getModuleById: (id: string) => unknown; invalidateModule: (module: never) => void }
}
type Hooks = {
  'astro:config:setup': (options: {
    config: Config
    addMiddleware: (middleware: { entrypoint: string; order: 'pre' | 'post' }) => void
    injectRoute: (route: { pattern: string; entrypoint: string; prerender?: boolean }) => void
    updateConfig: (config: { vite: unknown }) => void
  }) => void
  'astro:routes:resolved': (options: { routes: AstroRoute[] }) => void
  'astro:server:setup': (options: { server: DevServer }) => void
}
export type AffordancesIntegration = { name: string; hooks: Hooks }

const MODULE = 'virtual:affordances/astro'
const RESOLVED = `\0${MODULE}`

// astro.config: integrations: [affordances({ name: 'Acme Store' })]
export const affordances = ({
  name,
  origin,
  allowedOrigins,
}: AffordancesOptions = {}): AffordancesIntegration => {
  let root = process.cwd()
  let site: string | undefined
  let routes: AstroRoute[] = []
  let manifest = ''
  let dev: DevServer | undefined
  const write = () => {
    manifest = generate(root, routes, { name })
    const stale = dev?.moduleGraph.getModuleById(RESOLVED)
    if (stale) dev!.moduleGraph.invalidateModule(stale as never)
  }
  return {
    name: '@affordances/astro',
    hooks: {
      'astro:config:setup': ({ config, addMiddleware, injectRoute, updateConfig }) => {
        root = process.getBuiltinModule('node:url').fileURLToPath(config.root)
        site = config.site === undefined ? undefined : String(config.site)
        addMiddleware({ entrypoint: '@affordances/astro/middleware', order: 'pre' })
        // the site index has no page of the app's: this route makes its url the app's, so the middleware answers it
        injectRoute({
          pattern: WELL_KNOWN_PATH,
          entrypoint: '@affordances/astro/well-known',
          prerender: false,
        })
        updateConfig({
          vite: {
            // the server's copy goes through vite, so its middleware can import this module and the app's actions
            ssr: { noExternal: ['@affordances/astro'] },
            plugins: [
              {
                name: '@affordances/astro',
                resolveId: (id: string) => (id === MODULE ? RESOLVED : undefined),
                load: (id: string) =>
                  id === RESOLVED
                    ? `export { manifest } from ${JSON.stringify(manifest)}\nexport const options = ${JSON.stringify({ origin, site, allowedOrigins })}`
                    : undefined,
              },
            ],
          },
        })
      },
      // again under astro dev when a page is added or removed
      'astro:routes:resolved': ({ routes: resolved }) => {
        routes = resolved
        write()
      },
      // a page's state or actions file added or removed: the manifest again
      'astro:server:setup': ({ server }) => {
        dev = server
        for (const event of ['add', 'unlink'] as const)
          server.watcher.on(event, (file) => {
            if (ADJACENT.test(file)) write()
          })
      },
    },
  }
}

// src/lib/affordances.ts: export const { defineAction, defineState } = createAffordances({ auth })
export const createAffordances = <Session = never>(
  options: Pick<CoreOptions<Session>, 'auth'> = {},
) => createCore<Session>({ ...options, request: () => context().request })

export default affordances
