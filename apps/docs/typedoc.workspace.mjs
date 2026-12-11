// @ts-check
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * @param {string} cwd
 * @returns {Record<string, any>}
 */
const readPkg = (cwd) => {
  try {
    return JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'))
  } catch {
    return {}
  }
}

/**
 * entries whose source doesn't follow the names below: md's `astro` is its integration, while `src/astro/` holds
 * its components (exported as `./astro/components`)
 * @type {Record<string, string>}
 */
const sources = { astro: 'src/astro-integration/index.ts' }

/**
 * exports point at tsdown's output; each `./dist/<name>.js` was built from the entry tsdown was given,
 * which is `src/<name>.ts(x)` or `src/<name>/index.ts`, or for a nested export a flat name for a nested file:
 * `next-llms` from `src/next/llms.ts`, `react-client` from `src/react/client.ts` (see each package's
 * tsdown.config.ts)
 * @param {string} cwd
 * @param {string} dist
 */
const sourceOf = (cwd, dist) => {
  const name = dist.match(/^\.\/dist\/(.+)\.js$/)?.[1]
  if (!name) return
  if (sources[name]) return join(cwd, sources[name])
  const nested = name.replace('-', '/')
  return [name, ...(nested === name ? [] : [nested])]
    .flatMap((base) => [`src/${base}.ts`, `src/${base}.tsx`, `src/${base}/index.ts`])
    .map((file) => join(cwd, file))
    .find((file) => existsSync(file))
}

/**
 * an entry that re-exports .astro or .svelte components (md's `./svelte`): tsc can't read those files, so the
 * package's tsconfig excludes them and typedoc has nothing to document there
 * @param {string} file
 */
const reexportsComponents = (file) =>
  /from '\.\/[^']+\.(astro|svelte)'/.test(readFileSync(file, 'utf8'))

/**
 * the typedoc options for one package, or undefined to leave it out
 * @param {string} cwd
 * @returns {undefined | { name: string, description?: string, readme?: string, entryPoints: string[] }}
 */
export default (cwd) => {
  const pkg = readPkg(cwd)
  // private workspaces (e.g. @affordances/ui) are not part of the docs site
  if (pkg.private || !pkg.name) return

  // code entry points from package.json exports; schemas, fixtures, and other files aren't code.
  // bins (cli.ts) have no export, so they're never entry points
  const entryPoints = Object.values(pkg.exports ?? {})
    .map((p) => (typeof p === 'string' ? p : p.default))
    .filter((p) => typeof p === 'string')
    .map((p) => sourceOf(cwd, p))
    .filter((p) => p !== undefined)
    .filter((p) => !reexportsComponents(p))
  if (!entryPoints.length) return

  const readme = join(cwd, 'README.md')
  return {
    name: pkg.name,
    description: pkg.description,
    ...(existsSync(readme) && { readme }),
    entryPoints,
  }
}
