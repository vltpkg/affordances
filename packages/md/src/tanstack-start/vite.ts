// @affordances/md/tanstack-start/vite: md()'s vite plugin, listed beside tanstackStart() in vite.config.ts. it gives
// the app's server its route tree and md()'s options, as a module @affordances/md/tanstack-start imports
import { checkAliases, scanPublic, sourceRegex } from '../next/routes.ts'
import { type Build, BUILD_MODULE } from './build.ts'

export type MdOptions = {
  // Link: </x.md>; rel="alternate"; type="text/markdown" on every page, so agents can find the markdown
  link?: boolean
  // routes whose pages' own urls may end in .md, as path sources (['/package/:name']): there /x/readme.md is the page
  // readme.md when it exists, and the twin of /x/readme when it 404s
  literalMd?: string[]
  // public url shapes the app's router rewrites onto its routes, source → the route url it renders, as md() takes
  // them on next
  aliases?: Record<string, string>
  // urls md leaves alone, as path sources (['/admin/:path*']): no twin (.md and Accept: text/markdown get what they'd
  // get without md), no Link header, no entry in llms.txt or llms-full.txt
  exclude?: string[]
  // the site's public origin, which md's links name (https://shop.example): before AFFORDANCES_ORIGIN. on node a
  // request's url comes from its Host header, which md never links from
  origin?: string
  // the route tree TanStack Router generates, from the project root: tsr.config.json's generatedRouteTree, or
  // src/routeTree.gen.ts
  routeTree?: string
}

// the slice of vite's plugin api md() uses, so the package needs no vite of its own to type it
type Config = { root: string; publicDir: string | false; command: 'build' | 'serve' }
type EnvironmentConfig = { resolve?: { noExternal?: unknown } }
type DevRequest = { url?: string; headers: Record<string, string | string[] | undefined> }
type DevServer = {
  middlewares: { use: (handle: (req: DevRequest, res: unknown, next: () => void) => void) => void }
}
export type MdPlugin = {
  name: string
  configResolved: (config: Config) => void
  configureServer: { order: 'pre'; handler: (server: DevServer) => void }
  configEnvironment: (name: string, config: EnvironmentConfig) => EnvironmentConfig | undefined
  resolveId: (id: string) => string | undefined
  load: (id: string) => string | undefined
}

const RESOLVED = `\0${BUILD_MODULE}`

// where the router writes its tree: the option, tsr.config.json's, or the router's default
const routeTreeOf = (root: string, given: string | undefined) => {
  const fs = process.getBuiltinModule('node:fs')
  const path = process.getBuiltinModule('node:path')
  if (given) return path.resolve(root, given)
  try {
    const config = JSON.parse(fs.readFileSync(path.join(root, 'tsr.config.json'), 'utf8')) as {
      generatedRouteTree?: unknown
    }
    if (typeof config.generatedRouteTree === 'string')
      return path.resolve(root, config.generatedRouteTree)
  } catch {
    // no tsr.config.json, or none that says
  }
  return path.join(root, 'src', 'routeTree.gen.ts')
}

// whether a url is a file in vite's publicDir, which vite serves as it is
const inPublic = (dir: string, pathname: string) => {
  if (!dir) return false
  const fs = process.getBuiltinModule('node:fs')
  const path = process.getBuiltinModule('node:path')
  try {
    const file = path.join(dir, decodeURIComponent(pathname))
    return file.startsWith(dir + path.sep) && fs.statSync(file).isFile()
  } catch {
    return false
  }
}

// vite.config.ts: plugins: [tanstackStart(), md(), viteReact()]
export const md = ({
  link = true,
  literalMd = [],
  aliases = {},
  exclude = [],
  routeTree,
  origin,
}: MdOptions = {}): MdPlugin => {
  // a source the rules can't read throws here, when vite loads its config, not on the first request
  for (const source of [...literalMd, ...exclude]) sourceRegex(source)
  checkAliases(aliases, [])
  let source = ''
  let served = ''
  return {
    name: 'affordances-md',
    configResolved: ({ root, publicDir, command }) => {
      const path = process.getBuiltinModule('node:path')
      served = publicDir || ''
      const build: Build = {
        // vite's publicDir, as next's public/ is read
        public: publicDir ? scanPublic(path.dirname(publicDir), path.basename(publicDir)) : [],
        literal: literalMd,
        aliases: Object.entries(aliases),
        exclude,
        link,
        ...(origin && { origin: new URL(origin).origin }),
        dev: command === 'serve',
      }
      source = [
        `export { routeTree } from ${JSON.stringify(routeTreeOf(root, routeTree))}`,
        `export const build = ${JSON.stringify(build)}`,
      ].join('\n')
    },
    // under vite dev, nitro serves a url ending in .md as a file, unless the request says it's for a document (a
    // browser's navigation does; curl and an agent don't): a .md url that isn't a file in public/ says so, so it reaches
    // the server, as it does in production
    configureServer: {
      order: 'pre',
      // returns nothing: a function returned here is one vite runs after its own middleware
      handler: (server) => {
        server.middlewares.use((req, _res, next) => {
          const pathname = (req.url ?? '').split(/[?#]/, 1)[0]!
          if (
            /\.md$/i.test(pathname) &&
            !req.headers['sec-fetch-dest'] &&
            !inPublic(served, pathname)
          )
            req.headers['sec-fetch-dest'] = 'document'
          next()
        })
      },
    },
    // the server's copy of md goes through vite, so it can import this module; the browser never imports it
    configEnvironment: (name) =>
      name === 'client' ? undefined : { resolve: { noExternal: ['@affordances/md'] } },
    resolveId: (id) => (id === BUILD_MODULE ? RESOLVED : undefined),
    load: (id) => (id === RESOLVED ? source : undefined),
  }
}
