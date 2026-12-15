import { watch } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import type { NextConfig } from 'next'
import { graphLink } from '@affordances/core'
import { MEDIA_TYPE, WELL_KNOWN_PATH } from '@affordances/protocol'
import { findAppDir, generate } from './codegen.ts'
import { API_PATH } from './constants.ts'

export { API_PATH }

// set to the index's path on an app withAffordances wraps
export const INDEX_ENV = 'AFFORDANCES_INDEX'

export type Rewrite = {
  source: string
  destination: string
  has?: { type: 'header' | 'query'; key: string; value?: string }[]
}
export type Rewrites = { beforeFiles: Rewrite[]; afterFiles: Rewrite[]; fallback: Rewrite[] }

const escaped = MEDIA_TYPE.replace(/[.+]/g, '\\$&')

// every page: not api routes (ours included) and not next's internals
const page = '/:path((?!api/|_next/).+)'

// the same url answers html or a graph: agents ask with Accept (GET), Content-Type (POST), or ?affordances=1
const conditions: NonNullable<Rewrite['has']>[] = [
  [{ type: 'header', key: 'accept', value: `.*${escaped}.*` }],
  [{ type: 'header', key: 'content-type', value: `.*${escaped}.*` }],
  [{ type: 'query', key: 'affordances' }],
]

export const rewrites: Rewrite[] = [
  { source: WELL_KNOWN_PATH, destination: `${API_PATH}${WELL_KNOWN_PATH}` },
  ...conditions.flatMap((has) => [
    { source: '/', has, destination: API_PATH },
    { source: page, has, destination: `${API_PATH}/:path` },
  ]),
]

// /products/[slug] → /products/:slug, the path-to-regexp form next's headers() matches
export const toSource = (route: string) =>
  route
    .replace(/\[\[\.\.\.(\w+)\]\]/g, ':$1*')
    .replace(/\[\.\.\.(\w+)\]/g, ':$1+')
    .replace(/\[(\w+)\]/g, ':$1')

const normalize = (
  value: Awaited<ReturnType<NonNullable<NextConfig['rewrites']>>> | undefined,
): Rewrites =>
  Array.isArray(value)
    ? { beforeFiles: [], afterFiles: value as Rewrite[], fallback: [] }
    : {
        beforeFiles: (value?.beforeFiles ?? []) as Rewrite[],
        afterFiles: (value?.afterFiles ?? []) as Rewrite[],
        fallback: (value?.fallback ?? []) as Rewrite[],
      }

// a next config wrapper, the same shape as createMDX() or withMd: (config) => config
export type AffordancesPlugin = <C extends Config>(config: C) => C

export type AffordancesConfig = {
  // the site's name in /.well-known/affordances.json
  name?: string
  // the project root; defaults to the directory next runs in
  root?: string
  // more Affordances capabilities on the same app, applied in order after the graph, e.g. [md()] from @affordances/md/next
  plugins?: AffordancesPlugin[]
}

// the slice of NextConfig withAffordances touches; generic so it accepts whichever copy of next the app has
// webpack is typed loosely: its context drags in all of NextConfig, which two copies of next don't agree on
export type Config = Pick<
  NextConfig,
  'rewrites' | 'headers' | 'turbopack' | 'env' | 'cacheComponents'
> & {
  // oxlint-disable-next-line no-explicit-any
  webpack?: ((config: any, context: any) => any) | null
}

// next 16.0 to 16.4 with cacheComponents copies the whole Link header into a page's cache entry when its render sends
// one of its own (a font or stylesheet preload), next.config's values included, so each regeneration adds another
// copy of the graph's, until the header is too large to serve. 16.5.0 records only the render's own. its version as
// installed for the project, read from next/package.json; undefined when it can't be read
const nextVersion = (root: string): string | undefined => {
  try {
    const pkg = createRequire(path.join(root, 'package.json'))('next/package.json') as {
      version?: unknown
    }
    return typeof pkg.version === 'string' ? pkg.version : undefined
  } catch {
    return undefined
  }
}
// >=16.0.0 <16.5.0, as semver orders it: 16.5.0's prereleases come before 16.5.0
export const regrowsLink = (version: string | undefined) => {
  const [, major, minor, patch, pre] = /^(\d+)\.(\d+)\.(\d+)(-.+)?/.exec(version ?? '') ?? []
  if (Number(major) !== 16 || major === undefined) return false
  return Number(minor) < 5 || (Number(minor) === 5 && Number(patch) === 0 && pre !== undefined)
}
// said once per process, whichever of withAffordances and md() meets it first (md's says the same), and only when
// all of it holds: the app sets a Link, uses cacheComponents, and runs an affected next. it can't see whether a page
// sends a preload of next's own (that's decided as it renders), which the growth also takes, so it errs toward saying
// it: most pages do
const REGROWTH = Symbol.for('affordances.link-regrowth')
export const linkRegrowth = (root: string, cacheComponents: boolean, setsLink: boolean) => {
  const said = globalThis as { [REGROWTH]?: true }
  if (!cacheComponents || !setsLink || said[REGROWTH]) return
  const version = nextVersion(root)
  if (!regrowsLink(version)) return
  said[REGROWTH] = true
  console.warn(
    `[affordances] Next.js ${version} with cacheComponents adds another copy of each Link header value to a page every time it regenerates, until the header is too large to serve. Upgrade to Next.js 16.5.0 or later, which fixes it. Until then, md({ link: false }) turns off md()'s Link header; withAffordances' has no switch.`,
  )
}

export const withAffordances = <C extends Config>(
  nextConfig: C = {} as C,
  options: AffordancesConfig = {},
): C => {
  const root = options.root ?? process.cwd()
  const entries = generate(root, options)
  // a Link on each route with a graph
  linkRegrowth(root, nextConfig.cacheComponents === true, entries.length > 0)

  // dev: regenerate when an actions or state file changes; turbopack picks up the new manifest
  if (process.env.NODE_ENV === 'development') {
    let timer: ReturnType<typeof setTimeout> | undefined
    watch(findAppDir(root), { recursive: true }, (_, file) => {
      if (!file || !/(^|\/)(actions|state)\.[jt]sx?$/.test(file)) return
      clearTimeout(timer)
      timer = setTimeout(() => {
        try {
          generate(root, options)
        } catch (error) {
          console.error(`[affordances] ${(error as Error).message}`)
        }
      }, 50)
    }).unref()
  }

  // the route handler imports @affordances/next/manifest; point it at this app's generated one
  const manifest = path.join(root, '.affordances', 'manifest.ts')
  const afforded: C = {
    ...nextConfig,
    // where the app's Affordances index is, for plugins that read it when a request comes in (md's llms handlers):
    // in env, so it's there whichever wrapper runs first
    env: { ...nextConfig.env, [INDEX_ENV]: WELL_KNOWN_PATH },
    turbopack: {
      ...nextConfig.turbopack,
      // turbopack takes a path relative to the project, not an absolute one
      resolveAlias: {
        ...nextConfig.turbopack?.resolveAlias,
        '@affordances/next/manifest': `./${path.relative(process.cwd(), manifest)}`,
      },
    },
    webpack: (config, context) => {
      config.resolve.alias['@affordances/next/manifest'] = manifest
      return nextConfig.webpack ? nextConfig.webpack(config, context) : config
    },
    rewrites: async () => {
      const user = normalize(await nextConfig.rewrites?.())
      return { ...user, beforeFiles: [...rewrites, ...user.beforeFiles] }
    },
    headers: async () => [
      ...entries.map(({ route }) => ({
        source: toSource(route),
        headers: [{ key: 'Link', value: graphLink }],
      })),
      ...((await nextConfig.headers?.()) ?? []),
    ],
  }
  return (options.plugins ?? []).reduce((config, plugin) => plugin(config), afforded)
}
