import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  CodegenError,
  render as renderManifest,
  routeEntry,
  type RouteEntry,
} from '@affordances/core/codegen'

export { CodegenError, type RouteEntry }

const sources = ['.ts', '.tsx', '.js', '.jsx']

export const findAppDir = (root: string) => {
  for (const dir of ['app', 'src/app'])
    if (existsSync(path.join(root, dir))) return path.join(root, dir)
  throw new CodegenError(`No app directory in ${root}`)
}

// app/(shop)/products/[slug] → /products/[slug]; groups and parallel slots don't show in the url
const toRoute = (segments: string[]) =>
  `/${segments.filter((s) => !/^\(.*\)$/.test(s) && !s.startsWith('@')).join('/')}`

const findFile = (dir: string, base: string) =>
  sources.map((ext) => path.join(dir, base + ext)).find((file) => existsSync(file))

export const scan = (root: string): RouteEntry[] => {
  const appDir = findAppDir(root)
  const entries: RouteEntry[] = []
  const walk = (dir: string, segments: string[]) => {
    const state = findFile(dir, 'state')
    const actions = findFile(dir, 'actions')
    if (state || actions)
      entries.push(
        routeEntry(root, toRoute(segments), { state, actions }, { directive: 'use server' }),
      )
    for (const child of readdirSync(dir, { withFileTypes: true })) {
      // _private folders aren't routes; api/affordances is ours
      if (!child.isDirectory() || child.name.startsWith('_') || child.name === 'node_modules')
        continue
      walk(path.join(dir, child.name), [...segments, child.name])
    }
  }
  walk(appDir, [])
  return entries.toSorted((a, b) => a.route.localeCompare(b.route))
}

export const render = (entries: RouteEntry[], options: { name?: string } = {}) =>
  renderManifest(entries, {
    name: options.name,
    source: 'app/**/{actions,state}.ts',
    generator: '@affordances/next',
    types: '@affordances/next',
  })

// writes .affordances/manifest.ts only when it changed, so watchers don't loop
export const generate = (root: string, options: { name?: string } = {}) => {
  const entries = scan(root)
  const out = path.join(root, '.affordances', 'manifest.ts')
  const code = render(entries, options)
  mkdirSync(path.dirname(out), { recursive: true })
  if (!existsSync(out) || readFileSync(out, 'utf8') !== code) writeFileSync(out, code)
  return entries
}
