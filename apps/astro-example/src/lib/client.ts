import { createAffordancesClient, type AffordancesClient } from '@affordances/client'

// one client per page, in the browser only. astro islands are isolated, so there's no provider to wrap them: the
// layout's script connects this client (graph, WebMCP tools), and every island imports this module, which the bundle
// shares, so they all use the same one. a person's controls call with { via: 'ui' }; agents call through the tools
let client: AffordancesClient | undefined

// the confirm dialog island takes over from window.confirm once it hydrates
let ask: (message: string) => Promise<boolean> = async (message) => window.confirm(message)
export const setConfirm = (next: (message: string) => Promise<boolean>) => {
  ask = next
}

// a redirect the endpoint sends is followed when it's on this site, for a person's call and an agent's alike: the
// page is server-rendered, so the next page shows the change
const follow = (href: string) => {
  const target = new URL(href, location.href)
  if (target.origin === location.origin) location.assign(target)
}

export const getClient = () =>
  (client ??= createAffordancesClient({
    path: location.pathname + location.search,
    confirm: (message) => ask(message),
    onDelta: (delta) => {
      if (delta.redirect) follow(delta.redirect)
    },
  }))

// a person's call, in UI mode. its delta's error (if any) is the island's to show; the graph refetches after it
export const call = (action: string, input?: unknown, path?: string) =>
  getClient().call(action, input, { via: 'ui', ...(path && { path }) })
