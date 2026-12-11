// @affordances/md/sveltekit/vite: md()'s vite plugin, listed beside sveltekit() in vite.config.ts. it gives the app's
// server md's options and static/'s files, as a module @affordances/md/sveltekit imports; kit's own $app/manifest gives
// the routes
import { checkAliases, scanPublic, sourceRegex } from '../next/routes.ts'
import { type Build, BUILD_MODULE } from './build.ts'

export type MdOptions = {
  // Link: </x.md>; rel="alternate"; type="text/markdown" on each page rendered on demand, and a <link rel="alternate">
  // in every page's head, which is how kit's crawler finds a prerendered page's twin to write
  link?: boolean
  // routes whose pages' own urls may end in .md, as path sources (['/package/:name'])
  literalMd?: string[]
  // public url shapes the app reroutes onto its routes, source → the route url it renders
  aliases?: Record<string, string>
  // urls md leaves alone, as path sources (['/admin/:path*']): no twin, no Link, no entry in llms.txt or llms-full.txt
  exclude?: string[]
  // kit's static directory, from the project root: static by default
  assets?: string
}

// the slice of vite's plugin api md() uses, so the package needs no vite of its own to type it
type Config = { root: string }
export type MdPlugin = {
  name: string
  config: () => { ssr: { noExternal: string[] } }
  configResolved: (config: Config) => void
  resolveId: (id: string) => string | undefined
  load: (id: string) => string | undefined
}

const RESOLVED = `\0${BUILD_MODULE}`

// vite.config.ts: plugins: [sveltekit({ … }), md()]
export const md = ({
  link = true,
  literalMd = [],
  aliases = {},
  exclude = [],
  assets = 'static',
}: MdOptions = {}): MdPlugin => {
  // a source the rules can't read throws here, when vite loads its config, not on the first request
  for (const source of [...literalMd, ...exclude]) sourceRegex(source)
  checkAliases(aliases, [])
  let source = ''
  return {
    name: '@affordances/md',
    // md's handle imports kit's $app modules and this one, so the server's copy goes through vite
    config: () => ({ ssr: { noExternal: ['@affordances/md'] } }),
    configResolved: ({ root }) => {
      const build: Build = {
        public: scanPublic(root, assets),
        literal: literalMd,
        aliases: Object.entries(aliases),
        exclude,
        link,
      }
      source = `export const build = ${JSON.stringify(build)}`
    },
    resolveId: (id) => (id === BUILD_MODULE ? RESOLVED : undefined),
    load: (id) => (id === RESOLVED ? source : undefined),
  }
}
