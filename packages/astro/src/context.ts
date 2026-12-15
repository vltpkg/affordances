// astro has no ambient request: the middleware runs each request inside this store, with astro's own context, so an
// action's run, a state loader, or an action called from a page can reach context().cookies. node's AsyncLocalStorage,
// which workers have with the nodejs_compat flag
import { AsyncLocalStorage } from 'node:async_hooks'
import type { APIContext } from 'astro'

const storage = new AsyncLocalStorage<APIContext>()

// the current request's astro context: its request, cookies, locals, session and url
export const context = (): APIContext => {
  const current = storage.getStore()
  if (!current)
    throw new Error(
      "@affordances/astro: context() is only there while a request runs through affordances()'s middleware: in an action's run, a state loader, or a page",
    )
  return current
}

export const within = <T>(current: APIContext, run: () => T) => storage.run(current, run)
