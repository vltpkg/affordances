// @affordances/astro: Affordances on Astro, in the app's server code. createAffordances gives the app its defineAction
// and defineState, with the current request from astro's context, and context() is that context in an action's run.
// the integration astro.config lists is @affordances/astro/integration's: it imports core's codegen, which the server
// bundle must never pull in (on workers it can't: its parser is native)
import {
  createAffordances as createCore,
  type AffordancesOptions as CoreOptions,
} from '@affordances/core'
import { context } from './context.ts'

export { AffordancesError, redirect, type Ctx, type Manifest } from '@affordances/core'
export { context }

// src/lib/affordances.ts: export const { defineAction, defineState } = createAffordances({ auth })
export const createAffordances = <Session = never>(
  options: Pick<CoreOptions<Session>, 'auth'> = {},
) => createCore<Session>({ ...options, request: () => context().request })
