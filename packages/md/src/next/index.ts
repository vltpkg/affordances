// with its .js, as proxy.ts imports it: next.config loads this entry in plain node
import { NextRequest } from 'next/server.js'
import { flightStripper, fromDigest } from '../convert/index.ts'
import { mdPath } from '../path.ts'
import {
  createLlmsFullHandler as serverLlmsFullHandler,
  createLlmsTxtHandler as serverLlmsTxtHandler,
  createMdHandler as serverMdHandler,
  type LlmsFullOptions,
  type LlmsTxtOptions,
  type MdAdapter,
  type MdHandlerOptions,
  type OutputReader,
} from '../server/handler.ts'
import { builtCacheLife, CACHE_LIFE_ENV, cacheLifeEnv, customProfiles } from './cache.ts'
import {
  ALIASES_ENV,
  builtRoutes,
  checkAliases,
  HANDLERS_ENV,
  PUBLIC_ENV,
  publicPattern,
  EXCLUDE_ENV,
  LITERAL_ENV,
  once,
  ROUTES_ENV,
  scanApp,
  scanPublic,
  sourceRegex,
  linkSources,
  toSource,
  writeMarkdownRoutes,
} from './routes.ts'
import {
  accepts,
  apiRoute,
  LINK,
  MD_PATH,
  notOursOrRsc,
  rewrites,
  type Rewrite,
  type Rewrites,
} from './rules.ts'

// the proxy side, implemented once in ./proxy.ts (@affordances/md/next/proxy)
export {
  isMdRequest,
  MD_PATH,
  mdAliasPath,
  mdLink,
  mdPagePath,
  mdPath,
  mdProxy,
  type MdProxy,
  mdRewrite,
  RENDER_HEADER,
  rewrites,
  type Has,
  type Rewrite,
  type Rewrites,
} from './proxy.ts'

export type Header = { source: string; headers: { key: string; value: string }[] }
export type Config = {
  rewrites?: () => Promise<unknown> | unknown
  headers?: () => Promise<Header[]> | Header[]
  env?: Record<string, string | undefined>
  // the slice md() touches; as loose as next's own type (an interface with no index signature), so a NextConfig fits
  turbopack?: { resolveAlias?: Record<string, unknown> }
  // typed loosely: its context drags in all of NextConfig, which two copies of next don't agree on
  // oxlint-disable-next-line no-explicit-any
  webpack?: ((config: any, context: any) => any) | null
  // read for markdown.ts's publicCache, which names a profile or gives the same times
  cacheLife?: Record<string, { stale?: number; revalidate?: number; expire?: number }>
  expireTime?: number
  experimental?: { cacheLife?: unknown }
  // read to say when the installed next grows a page's Link header (linkRegrowth)
  cacheComponents?: boolean
}

const normalize = (value: unknown): Rewrites =>
  Array.isArray(value)
    ? { beforeFiles: [], afterFiles: value as Rewrite[], fallback: [] }
    : {
        beforeFiles: [],
        afterFiles: [],
        fallback: [],
        ...(value as Partial<Rewrites> | undefined),
      }

// a page's last param as one that never ends in .md, so a page's own twin (/docs/x.md on /docs/:slug+) doesn't
// match its rule and get pointed at /docs/x.md.md
const notTwin = (source: string) =>
  source.replace(
    /(?<!\\):(\w+)\+?$/,
    (whole, name: string) => `:${name}((?!.*\\.md$)${whole.endsWith('+') ? '.+' : '[^/]+'})`,
  )

// a source whose first segment is a param, kept off api routes and next's internals as the rewrites are: a root
// catch-all (/:slug+) would otherwise put a page's Link on /api/cart and /_next/static/…
const notInternal = (source: string) =>
  source.replace(
    /^\/:(\w+)(?:\((.*)\))?/,
    (_, name: string, own?: string) =>
      // a lookahead's $ is the whole path's end, so a segment's end is spelled (?:/|$)
      `/:${name}((?!(?:api|_next)(?:/|$))${own ?? '[^/]+'})`,
  )
// public/'s files take back the Link a page's rule gave them (a root catch-all's, /docs/[slug]'s): one rule after
// md()'s own, on the pattern hasTwin reads too, so a file never says it has a twin it doesn't have
const publicLinks = (files: string[]): Header[] => {
  const pattern = publicPattern(files)
  return pattern ? [{ source: `/:file(${pattern})`, headers: [{ key: 'Link', value: '' }] }] : []
}

// the Link rules for a source, a page's (/products/:slug) or an alias's (/package/@:scope/:name): one per way its
// optional params can be there (linkSources), each kept off its own twin and off api routes and next's internals.
// notTwin makes a repeated last param one patterned param, which a value fills as :name. undefined when next can't
// fill a value from the source
const linkRules = (source: string) =>
  linkSources(source)?.map(({ source: part, template }) => {
    const guarded = notInternal(notTwin(part))
    const filled = guarded === notInternal(part) ? template : template.replace(/:(\w+)\+$/, ':$1')
    return {
      source: guarded,
      value: `<${mdPath(filled).replace(/[?#\\]/g, encodeURIComponent)}>; ${LINK}`,
    }
  })

// each page's Link header: /products/[slug] → </products/:slug.md>, filled in by next per request
const alternates = (pages: string[]) =>
  pages
    .filter((route) => !apiRoute.test(route))
    .map((route) => ({ source: toSource(route), parts: linkRules(toSource(route)) ?? [] }))

// each alias's Link header, on its public source: '/package/@:scope/:name' → </package/@:scope/:name.md>, the same
// whichever alias matches. a source next can't fill a value from gets none, and md() says so
const aliasAlternates = (aliases: Record<string, string>): Header[] =>
  Object.keys(aliases).flatMap((source) => {
    const rules = linkRules(source)
    if (!rules)
      console.warn(
        `[affordances-md] md({ aliases }): '${source}' gets no Link header: Next can't put an unnamed param in a header, and more than three optional params would take a rule for each way they combine. Name each param (:name(pattern)).`,
      )
    return (rules ?? []).map(({ source: part, value }) => ({
      source: part,
      headers: [{ key: 'Link', value }],
    }))
  })

// a few of a source's urls, each shape of it (a repeated param as none, one or two segments), to tell how much of it
// md({ exclude }) covers: only those the source itself matches. a param's value is one no folder or source names, so
// a sample never stands for a url it isn't
const SAMPLE = 'md-sample-0'
const samples = (source: string) => {
  let paths = ['']
  for (const segment of source.split('/').slice(1)) {
    const param = /^:\w+(?:\([^)]*\))?([*+?])?$/.exec(segment)
    const kind = param?.[1]
    const options = !param
      ? [segment.replace(/:\w+(?:\([^)]*\))?/g, SAMPLE).replace(/\\(.)/g, '$1')]
      : kind === '*'
        ? ['', SAMPLE, `${SAMPLE}/${SAMPLE}`]
        : kind === '+'
          ? [SAMPLE, `${SAMPLE}/${SAMPLE}`]
          : kind === '?'
            ? ['', SAMPLE]
            : [SAMPLE]
    paths = paths.flatMap((path) => options.map((option) => (option ? `${path}/${option}` : path)))
    paths = paths.slice(0, 64)
  }
  const own = sourceRegex(source)
  return paths.map((path) => path || '/').filter((path) => own.test(path))
}

// how much of a page's or an alias's source md({ exclude }) covers: all of it, when every url of it is excluded (it
// gets no Link rule), and the exclude sources that cover some of it, when the source matches one of theirs (each gets
// a rule taking the Link back on its own urls)
const coverage = (
  source: string,
  excluded: { source: string; regex: RegExp; samples: string[] }[],
) => {
  if (!excluded.length) return { all: false, partly: [] }
  const paths = samples(source)
  const all =
    paths.length > 0 && paths.every((path) => excluded.some(({ regex }) => regex.test(path)))
  const own = sourceRegex(source)
  return { all, partly: all ? [] : excluded.filter((e) => e.samples.some((p) => own.test(p))) }
}

// a rule already setting Link on a page's source (Affordances' rel="affordances") gets ours appended, split into
// the same parts: next keeps only the last value of a header two rules set, so a separate rule would replace it
const withAlternates = (
  user: Header[],
  pages: string[],
  aliases: Record<string, string>,
  files: string[] = [],
  exclude: string[] = [],
): Header[] => {
  const excluded = exclude.map((source) => ({
    source,
    regex: sourceRegex(source),
    samples: samples(source),
  }))
  // a page or alias md({ exclude }) covers wholly gets no Link of md's; one it covers in part keeps its rules, and a
  // last rule gives the excluded urls the app's own Link without md's (clears)
  const clears = new Set<string>()
  const kept = (source: string) => {
    const { all, partly } = coverage(source, excluded)
    for (const { source: covering } of partly) clears.add(covering)
    return !all
  }
  const bySource = new Map(
    alternates(pages.filter((route) => kept(toSource(route)))).map(({ source, parts }) => [
      source,
      parts,
    ]),
  )
  const claimed = new Set<string>()
  // new rules, never the app's own changed in place. every rule setting Link on the source gets it, since the last wins
  const merged = user.flatMap((rule) => {
    const parts = rule.headers.some(isLink) ? bySource.get(rule.source) : undefined
    if (!parts) return [rule]
    claimed.add(rule.source)
    return parts.map(({ source, value }) => ({
      ...rule,
      source,
      headers: rule.headers.map((h) => (isLink(h) ? { ...h, value: `${h.value}, ${value}` } : h)),
    }))
  })
  const own = [...bySource]
    .filter(([source]) => !claimed.has(source))
    .flatMap(([, parts]) => parts)
    .map(({ source, value }) => ({ source, headers: [{ key: 'Link', value }] }))
  // first, so a Link the app sets itself on a broader source still wins; an alias's after a page's, since it's the
  // public url's own
  const keptAliases = Object.fromEntries(Object.entries(aliases).filter(([source]) => kept(source)))
  // after everything, the app's own rules too: on a url md leaves alone, its Link is the app's own (withAffordances'
  // rel="affordances" among them), as next would give it without md, and md's value never rides along
  const cleared = excluded
    .filter(({ source }) => clears.has(source))
    .map((covering) => ({
      source: covering.source,
      headers: [{ key: 'Link', value: ownLink(user, covering) }],
    }))
  return [...own, ...aliasAlternates(keptAliases), ...publicLinks(files), ...merged, ...cleared]
}
const isLink = (header: { key: string }) => header.key.toLowerCase() === 'link'

// the Link the app's own rules give an exclude source's urls, as next would without md: the value of the last rule
// setting it whose source covers every url of the exclude source, or none (''). a rule that covers only some of them,
// or sets it only when a request has something (has, missing), can't be kept on just those urls: md says so once, and
// they get none
const ownLink = (
  user: Header[],
  { source, regex: excludes, samples: paths }: { source: string; regex: RegExp; samples: string[] },
) => {
  let value = ''
  for (const rule of user) {
    const link = rule.headers.find(isLink)
    if (!link) continue
    const regex = sourceRegex(rule.source)
    const hits = paths.filter((path) => regex.test(path)).length
    // a rule narrower than the exclude source covers urls of it that none of its samples is
    if (!hits && !samples(rule.source).some((path) => excludes.test(path))) continue
    const conditional = 'has' in rule || 'missing' in rule
    if (hits < paths.length || conditional) {
      once(
        `exclude ${source} ${rule.source}`,
        `[affordances-md] md({ exclude }): '${source}' takes in only part of next.config's Link rule for '${rule.source}'${conditional ? ', which applies under a condition' : ''}, so md can't keep that Link on just the excluded urls: they get no Link. Set it from proxy.ts for them, or exclude all of '${rule.source}'.`,
        { production: true },
      )
      return ''
    }
    value = link.value
  }
  return value
}

// next 16.0 to 16.4 with cacheComponents copies the whole Link header into a page's cache entry when its render sends
// one of its own (a font or stylesheet preload), next.config's values included, so each regeneration adds another
// copy of md()'s, until the header is too large to serve. 16.5.0 records only the render's own. its version as
// installed for the project, read from next/package.json; undefined when it can't be read
const nextVersion = (root: string): string | undefined => {
  try {
    const { createRequire } = process.getBuiltinModule('node:module')
    const { join } = process.getBuiltinModule('node:path')
    const pkg = createRequire(join(root, 'package.json'))('next/package.json') as {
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
// said once per process, whichever of md() and withAffordances meets it first, and only when all of it holds: the
// app sets a Link, uses cacheComponents, and runs an affected next. it can't see whether a page sends a preload of
// next's own (that's decided as it renders), which the growth also takes, so it errs toward saying it: most pages do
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

export type MdOptions = {
  // the project root, to find app/; defaults to the directory next runs in
  root?: string
  // Link: </x.md>; rel="alternate"; type="text/markdown" on every page, so agents can find the markdown
  link?: boolean
  // routes whose pages' own urls may end in .md, as next sources (['/package/:name']): there /x/readme.md is the page
  // readme.md when it exists, and the twin of /x/readme when it 404s. costs that 404 render on each twin request
  literalMd?: string[]
  // public url shapes your proxy.ts or rewrites map onto app/ routes, in next's rewrite syntax: source → the url the
  // route answers. { '/package/@:scope/:name/:rest*': '/package/@:scope%2F:name/:rest*' } lets /package/@babel/core
  // get its Link header, twin links and app/package/[pkg]/markdown.ts. the first that matches wins
  aliases?: Record<string, string>
  // urls md leaves alone, as next sources (['/admin/:path*']): no twin (.md and Accept: text/markdown get what they'd
  // get without md), no Link header, no entry in llms.txt or llms-full.txt. matched against the page a request is for,
  // so '/admin/:path*' covers /admin/users.md too; it wins over literalMd, aliases and a route's markdown.ts
  exclude?: string[]
  // the site's public origin, which md's links name (a twin's url and canonical Link, every link in llms.txt and
  // llms-full.txt): 'https://shop.example'. before AFFORDANCES_ORIGIN. without either, links are relative to the site,
  // except on vercel, where the request's url is the site's. never where md fetches pages (AFFORDANCES_MD_ORIGIN)
  site?: string
}

// a next config wrapper, like createMDX(): md()(config), or withAffordances(config, { plugins: [md()] })
export const md =
  ({
    root = process.cwd(),
    link = true,
    literalMd = [],
    aliases = {},
    exclude = [],
    site,
  }: MdOptions = {}) =>
  <C extends Config>(config: C): C => {
    // read once, when next loads its config; a page or markdown.ts added during next dev shows up after a restart
    // the cacheLife profiles a publicCache can name, next's own and next.config's
    // next.config's cacheLife, where next reads it: experimental.cacheLife, which next 16 still takes, replaces the
    // top-level one (config.js warnOptionHasBeenMovedOutOfExperimental, 16.3.0 and 16.4.3)
    const life =
      config.experimental && 'cacheLife' in config.experimental
        ? config.experimental.cacheLife
        : config.cacheLife
    const profiles = customProfiles(life)
    const { pages, markdown, problems, handlers } = scanApp(root)
    const files = scanPublic(root)
    const generated = writeMarkdownRoutes(root, markdown, problems, profiles)
    const cacheLife = cacheLifeEnv(life, config.expireTime)
    // a source next would reject throws here, not on the first request
    for (const source of [...literalMd, ...exclude]) sourceRegex(source)
    checkAliases(aliases, pages)
    const aliased = Object.entries(aliases)
    linkRegrowth(
      root,
      config.cacheComponents === true,
      link && (pages.length > 0 || aliased.length > 0),
    )
    return {
      ...config,
      env: {
        ...config.env,
        [ROUTES_ENV]: JSON.stringify(pages),
        ...(handlers.length && { [HANDLERS_ENV]: JSON.stringify(handlers) }),
        ...(files.length && { [PUBLIC_ENV]: JSON.stringify(files) }),
        ...(cacheLife && { [CACHE_LIFE_ENV]: cacheLife }),
        ...(literalMd.length && { [LITERAL_ENV]: JSON.stringify(literalMd) }),
        ...(exclude.length && { [EXCLUDE_ENV]: JSON.stringify(exclude) }),
        ...(aliased.length && { [ALIASES_ENV]: JSON.stringify(aliased) }),
        ...(site && { [SITE_ENV]: new URL(site).origin }),
        // the token mdProxy's adopt and rewrite carry a gate's answer to the handler with: new on each build, and the same
        // in every process of it, since next build loads the config before it starts its workers, which inherit its env.
        // both bundlers inline it into the handler and the proxy where they spell it out. written by computed key: the
        // route imports this entry, so webpack's DefinePlugin sees this line too, and would make process.env.NAME's
        // write `"<token>" ??= ...`, which fails the build
        [ADOPT_ENV]: (process.env[ADOPT_ENV] ??= crypto.randomUUID()),
      },
      rewrites: async () => {
        const user = normalize(await config.rewrites?.())
        // after whatever came first (e.g. Affordances' graph rewrites), so each keeps its own media type
        return {
          ...user,
          // a literal route's page that ends in .md, asked for with Accept: the general rule leaves .md to afterFiles,
          // which a static page of that name would beat
          beforeFiles: [
            ...user.beforeFiles,
            ...rewrites.beforeFiles,
            ...literalMd.map((source) => ({
              source,
              has: accepts,
              missing: notOursOrRsc,
              destination: MD_PATH,
            })),
          ],
          afterFiles: [...rewrites.afterFiles, ...user.afterFiles],
        }
      },
      headers: async () => {
        const user = (await config.headers?.()) ?? []
        return link ? withAlternates(user, pages, aliases, files, exclude) : user
      },
      // the handler imports @affordances/md/routes; point it at this app's generated one
      ...(generated && {
        turbopack: {
          ...config.turbopack,
          // turbopack takes a path relative to the project (md()'s root), not an absolute one, nor one from the cwd,
          // which differs when next runs another directory (next dev apps/web)
          resolveAlias: {
            ...config.turbopack?.resolveAlias,
            '@affordances/md/routes': `./${process.getBuiltinModule('node:path').relative(root, generated)}`,
          },
        },
        // oxlint-disable-next-line no-explicit-any
        webpack: (webpack: any, context: any) => {
          webpack.resolve.alias['@affordances/md/routes'] = generated
          return config.webpack ? config.webpack(webpack, context) : webpack
        },
      }),
    }
  }

export const withMd = <C extends Config>(config: C, options?: MdOptions): C => md(options)(config)

// for generateMetadata: { alternates: mdAlternate('/blog/post') }
export const mdAlternate = (path: string) => ({ types: { 'text/markdown': mdPath(path) } })

// the handler and the llms handlers, md/server's, with next as their framework
export {
  type CacheLifeProfile,
  type LlmsCache,
  type LlmsFetchOptions,
  type LlmsFullOptions,
  type LlmsFullPage,
  type LlmsLink,
  type LlmsSection,
  type LlmsTxtOptions,
  type Markdown,
  type MarkdownArgs,
  type MarkdownModule,
  type MarkdownResult,
  type MarkdownRoutes,
  type MdHandlerOptions,
  type NotFoundMarkdown,
  type NotFoundResult,
  type Pages,
  PARTIAL_HEADER,
  type PathParams,
  type PublicCache,
  type RouteArgs,
  type RouteParams,
  type SegmentParams,
  type SlotResult,
  type Slots,
  type Uncached,
  UNCACHED_HEADER,
} from '../server/handler.ts'

// the token mdProxy's adopt and rewrite carry a gate's answer to the handler with (md()'s env, above)
const ADOPT_ENV = 'AFFORDANCES_MD_ADOPT'

// next's own output: its flight pushes, the digests of notFound(), redirect() and the like, client navigations' RSC
// fetches, and the headers its proxy.ts sets
export const nextReader: OutputReader = {
  name: 'Next.js',
  strip: flightStripper,
  digest: fromDigest,
  unknown: (digest) => digest.startsWith('NEXT_') && !fromDigest(digest),
  passthrough: (request) => Boolean(request.headers.get('rsc')),
  // a client navigation's flight headers, as of next 16.4's app-router-headers
  forward: [
    'rsc',
    'next-router-state-tree',
    'next-router-prefetch',
    'next-router-segment-prefetch',
    'next-url',
    'next-hmr-refresh',
  ],
  internal: (name) => name.startsWith('x-middleware-'),
}

// the origin md's links name: md({ site }), then AFFORDANCES_ORIGIN; else the request's own on vercel, where the platform
// sets its Host and scheme; else none (links relative to the site), said once. next start builds a request's url from
// its own hostname (localhost behind a proxy), and trustHostHeader or a custom server from the Host header, so neither
// is the site's. spelled out: next inlines process.env.NAME, never process.env[name]
export const SITE_ENV = 'AFFORDANCES_MD_SITE'
let unsited = false
const siteOf = (): string | null | undefined => {
  const given = process.env.AFFORDANCES_MD_SITE || process.env.AFFORDANCES_ORIGIN
  if (given) return new URL(given).origin
  if (process.env.VERCEL) return undefined
  if (!unsited) {
    unsited = true
    console.warn(
      "[affordances-md] llms.txt, llms-full.txt and each page's markdown link relative to the site, since it has no url: set md({ site: 'https://shop.example' }) in next.config, or AFFORDANCES_ORIGIN.",
    )
  }
  return null
}

// what md/server reads of a next app: what md() passed through next's env (each spelled out: next inlines
// process.env.NAME, never process.env[name]), the markdown.ts routes @affordances/md/routes is aliased to, and next's
// own request and output. pages are fetched over the network, through the rewrites and proxy.ts
const nextAdapter: MdAdapter = {
  routes: builtRoutes,
  markdownRoutes: async () => (await import('@affordances/md/routes')).routes,
  token: () => process.env.AFFORDANCES_MD_ADOPT,
  reader: nextReader,
  // md's own NextRequest (nextUrl, cookies), since in a built app next's is another copy of the class
  request: (url, init) => new NextRequest(url, init),
  cacheLife: builtCacheLife,
  // an app md() describes serves an index only when withAffordances says so (AFFORDANCES_INDEX), whichever wrapper
  // ran first; without md() (a test) it's asked for
  index: () =>
    process.env.AFFORDANCES_MD_ROUTES !== undefined && !process.env.AFFORDANCES_INDEX
      ? false
      : undefined,
  // where md fetches pages: AFFORDANCES_MD_ORIGIN, else next's own host over http:, since next takes a request's scheme
  // from X-Forwarded-Proto, which any caller can send (on vercel, the platform sets it: the request's own)
  defaultOrigin: (request) =>
    process.env.AFFORDANCES_MD_ORIGIN ??
    (process.env.VERCEL ? undefined : `http://${new URL(request.url).host}`),
  site: siteOf,
}

// the markdown of the page a request is for
export const createMdHandler = (options: MdHandlerOptions = {}) =>
  serverMdHandler({ ...options, ...nextAdapter })
export const createLlmsFullHandler = (options: LlmsFullOptions = {}) =>
  serverLlmsFullHandler({ ...options, ...nextAdapter })
export const createLlmsTxtHandler = (options: LlmsTxtOptions = {}) =>
  serverLlmsTxtHandler({ ...options, ...nextAdapter })

// app/api/affordances/md/[[...path]]/route.ts: export { GET } from '@affordances/md/next'
export const GET = /* @__PURE__ */ createMdHandler()
