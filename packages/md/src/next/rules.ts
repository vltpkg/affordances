// the rules and matchers the markdown rewrites, mdRewrite and the handler share: md/server's, over the routes md()
// passed through next's env, and next's own rewrites. a leaf: it imports neither the converter nor the markdown.ts
// routes, so @affordances/md/next/proxy stays small
import {
  accepts,
  aliasPath as serverAliasPath,
  hasTwin as serverHasTwin,
  isExcluded as serverIsExcluded,
  isLiteral as serverIsLiteral,
  isPublicFile as serverIsPublicFile,
  MD_PATH,
  pagePattern,
  pageRoute as serverPageRoute,
  RENDER_HEADER,
  twinLocation as serverTwinLocation,
  type Has,
} from '../server/rules.ts'
import { builtRoutes } from './routes.ts'

export {
  accepts,
  ADOPT_HEADER,
  apiRoute,
  handlerPath,
  handlerPrefix,
  isPage,
  LINK,
  matches,
  MD_PATH,
  pageRegex,
  present,
  RENDER_HEADER,
  suffixRegex,
  twinUrl,
  type Has,
} from '../server/rules.ts'

export type Rewrite = { source: string; destination: string; has?: Has[]; missing?: Has[] }
export type Rewrites = { beforeFiles: Rewrite[]; afterFiles: Rewrite[]; fallback: Rewrite[] }
const notOurs: Has[] = [{ type: 'header', key: RENDER_HEADER }]
// not our own render, and not next's client navigations, which ask for the RSC payload with an RSC header and an
// _rsc param. next hides both from a proxy.ts unless skipProxyUrlNormalize is set
export const notOursOrRsc: Has[] = [
  ...notOurs,
  { type: 'header', key: 'rsc' },
  { type: 'query', key: '_rsc' },
]

export const rewrites = {
  // Accept: text/markdown at the page's own url (browsers never ask for it, so a pattern match is enough). a route
  // handler there (/llms.txt) is passed through by the handler as it is
  beforeFiles: [
    { source: '/', has: accepts, missing: notOursOrRsc, destination: MD_PATH },
    {
      source: `/:path(${pagePattern})`,
      has: accepts,
      missing: notOursOrRsc,
      destination: `${MD_PATH}/:path`,
    },
  ],
  // /blog/post.md and /index.md; afterFiles, so a real .md file in public/ still wins
  afterFiles: [
    { source: '/index.md', missing: notOurs, destination: MD_PATH },
    // never api routes or next's internals, as the Accept rule
    {
      source: '/:path((?!api/|_next/)(?:[^/]+/)*[^/]+)\\.md',
      missing: notOurs,
      destination: `${MD_PATH}/:path`,
    },
  ],
} satisfies Partial<Rewrites>

// md/server's rules over this build's routes, as md() passed them through next's env
export const isLiteral = (pathname: string) => serverIsLiteral(builtRoutes(), pathname)
export const isExcluded = (page: string) => serverIsExcluded(builtRoutes(), page)
export const aliasPath = (pathname: string) => serverAliasPath(builtRoutes(), pathname)
export const isPublicFile = (pathname: string) => serverIsPublicFile(builtRoutes(), pathname)
export const twinLocation = (target: URL, from: URL) =>
  serverTwinLocation(builtRoutes(), target, from)
export const pageRoute = (pathname: string, options: { strict: boolean; routes?: string[] }) =>
  serverPageRoute(builtRoutes(), pathname, options)
export const hasTwin = (pathname: string) => serverHasTwin(builtRoutes(), pathname)
