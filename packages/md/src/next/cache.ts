// markdown.ts's publicCache over the cacheLife md() passed through next's env: md/server's, with next's profiles
import { publicCacheControl as serverPublicCacheControl } from '../server/cache.ts'

export {
  CACHE_LIFE_ENV,
  cacheControlFor,
  cacheLifeEnv,
  customProfiles,
  PROFILES,
  type Life,
} from '../server/cache.ts'

// spelled out: next inlines process.env.NAME, never process.env[name]
export const builtCacheLife = () => process.env.AFFORDANCES_MD_CACHE_LIFE
export const publicCacheControl = (value: unknown) =>
  serverPublicCacheControl(value, builtCacheLife())
