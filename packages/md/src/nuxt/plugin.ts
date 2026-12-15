// @affordances/md/nuxt/plugin: the nitro plugin md's nuxt module adds, never imported by an app. it hands md nitro's
// in-process fetch, and gives each page's html its Link, Vary and <link rel="alternate">
import { type H3Event, useLocalFetch, withTwin } from './server.ts'

// the slice of nitro's app md uses
export type NitroApp = {
  localFetch: (path: string, init?: RequestInit) => Promise<Response>
  hooks: {
    hook: (
      name: 'render:response',
      run: (
        response: { body?: unknown; headers?: Record<string, string> },
        context: { event: H3Event },
      ) => void,
    ) => void
  }
}

export default (nitroApp: NitroApp) => {
  useLocalFetch(nitroApp.localFetch)
  nitroApp.hooks.hook('render:response', (response, { event }) => withTwin(response, event))
}
