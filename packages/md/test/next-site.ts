import { afterEach, beforeEach, vi } from 'vitest'

// md/next's tests describe a deployed site: its links name https://shop.test (md({ site }) or AFFORDANCES_ORIGIN), and
// md reaches the app there (AFFORDANCES_MD_ORIGIN). without a site, links are relative (see next-origin.test.ts)
export const deployedAt = (site: string) => {
  beforeEach(() => {
    vi.stubEnv('AFFORDANCES_ORIGIN', site)
    vi.stubEnv('AFFORDANCES_MD_ORIGIN', site)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })
}
