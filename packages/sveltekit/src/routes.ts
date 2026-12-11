// kit's routes as core's patterns, and the app's graph files as core's manifest. a route id is the folder under
// src/routes: groups ((shop)) aren't in the url, a matcher ([id=integer]) is a param, an optional param ([[lang]]) is a
// route with it and one without, and a rest param ([...rest]) also matches no segment, as next's [[...rest]] does
import { type AnyAction, type AnyState, isAction, isState, type Manifest } from '@affordances/core'

const segments = (segment: string): (string | undefined)[] => {
  if (/^\(.*\)$/.test(segment)) return [undefined]
  const rest = /^\[\.\.\.(\w+)(?:=\w+)?\]$/.exec(segment)
  if (rest) return [`[[...${rest[1]}]]`]
  const optional = /^\[\[(\w+)(?:=\w+)?\]\]$/.exec(segment)
  if (optional) return [`[${optional[1]}]`, undefined]
  const param = /\[(\w+)(?:=\w+)?\]/.exec(segment)
  return [param ? `[${param[1]}]` : segment]
}

// each pattern a kit route id stands for, in next's syntax, which core's routes are written in
export const patterns = (id: string): string[] => {
  let routes = ['']
  for (const segment of id.split('/').filter(Boolean)) {
    const ways = segments(segment)
    routes = routes.flatMap((route) =>
      ways.map((way) => (way === undefined ? route : `${route}/${way}`)),
    )
  }
  return [...new Set(routes.map((route) => route || '/'))]
}

// a page's own files: state.server.ts and actions.server.ts in its folder. kit's router reads only + files, so they're
// never routes, and .server keeps them out of the browser's bundle
export const GLOB = '/src/routes/**/{state,actions}.server.{ts,js}'
const FILE = /^\/src\/routes(\/.*)?\/(state|actions)\.server\.[jt]s$/

// the manifest from the graph files the plugin's glob found: each folder's state (its default export) and actions
// (every action it exports), on each pattern its route id stands for
export const manifestOf = (
  modules: Record<string, Record<string, unknown>>,
  name?: string,
): Manifest => {
  const routes: Record<string, { state?: AnyState; actions: AnyAction[] }> = {}
  for (const [file, module] of Object.entries(modules)) {
    const found = FILE.exec(file)
    if (!found) continue
    const [, id = '/', kind] = found
    for (const pattern of patterns(id)) {
      const entry = (routes[pattern] ??= { actions: [] })
      if (kind === 'state' && isState(module.default)) entry.state = module.default
      if (kind === 'actions') entry.actions.push(...Object.values(module).filter(isAction))
    }
  }
  return { ...(name && { name }), routes }
}
