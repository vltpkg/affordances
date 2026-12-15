// @affordances/nuxt/plugin: the nitro plugin the module adds, never imported by an app. a graph page's html gets the
// graph's Link and Vary: Accept, since its url answers the graph too
import { compile, graphLink, match } from '@affordances/core'
import { build, pages } from '#affordances/nuxt'
import { pathUrl } from './build.ts'

type Rendered = { headers?: Record<string, string> }
type NitroApp = {
  hooks: {
    hook: (
      name: 'render:response',
      run: (response: Rendered, context: { event: { path: string } }) => void,
    ) => void
  }
}

let compiled: ReturnType<typeof compile>[] | undefined
export const withLink = (rendered: Rendered, path: string) => {
  const { pathname } = pathUrl(path)
  compiled ??= pages.flatMap((page) => page.patterns.map(compile))
  if (!compiled.some((route) => match(route, pathname))) return
  const headers = (rendered.headers ??= {})
  const type = Object.entries(headers).find(([name]) => name.toLowerCase() === 'content-type')
  if (type && !/^text\/html/i.test(type[1])) return
  headers.link = headers.link ? `${headers.link}, ${graphLink}` : graphLink
  if (!/(^|,)\s*accept\s*(,|$)/i.test(headers.vary ?? ''))
    headers.vary = headers.vary ? `${headers.vary}, Accept` : 'Accept'
}

export default (nitroApp: NitroApp) => {
  void build
  nitroApp.hooks.hook('render:response', (response, { event }) => withLink(response, event.path))
}
