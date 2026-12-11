// @affordances/nuxt/runtime: Affordances in a nuxt app's server code. createAffordances gives the app its defineAction
// and defineState, with the current request; context() is the request's h3 event, for an action's run or a state
// loader (setCookie(context().event, ...)). node's AsyncLocalStorage, which workers have with nodejs_compat, which
// nitro's cloudflare presets turn on
import { AsyncLocalStorage } from 'node:async_hooks'
import {
  type AffordancesOptions as CoreOptions,
  createAffordances as createCore,
} from '@affordances/core'
import type { H3Event } from 'h3'

export { AffordancesError, redirect, type Ctx, type Manifest } from '@affordances/core'

export type Context = { event: H3Event; request: Request }
const storage = new AsyncLocalStorage<Context>()

// the current request's h3 event and its web request, while the module's middleware answers it
export const context = (): Context => {
  const current = storage.getStore()
  if (!current)
    throw new Error(
      "[affordances] context() is only set while @affordances/nuxt's middleware answers a request: in an action's run or a state loader",
    )
  return current
}
// the middleware's own: runs its answer inside the request's context
export const withContext = <T>(current: Context, run: () => T) => storage.run(current, run)

// server/utils/affordances.ts: export const { defineAction, defineState } = createAffordances({ auth })
export const createAffordances = <Session = never>(
  options: Pick<CoreOptions<Session>, 'auth'> = {},
) => createCore<Session>({ ...options, request: () => context().request })
