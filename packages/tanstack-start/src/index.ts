// @affordances/tanstack-start: defineAction and defineState for a route's -<route>.actions.ts and -<route>.state.ts.
// an action called straight from server code (a loader, a server fn) runs as the ui path does, with start's request
// and router's redirect
import { createAffordances as createCore, type AffordancesOptions } from '@affordances/core'
import { redirect as routerRedirect } from '@tanstack/react-router'

export { AffordancesError, redirect, type Ctx, type Manifest } from '@affordances/core'

// start's ambient request, where a server fn or a loader is running
const request = async () => (await import('@tanstack/react-start/server')).getRequest()
// router's redirect, thrown as start expects from server code
const redirect = (to: string): never => {
  throw routerRedirect({ href: to })
}

export const createAffordances = <Session = never>(
  options: Pick<AffordancesOptions<Session>, 'auth'> = {},
) => createCore<Session>({ ...options, request, redirect })

export const { defineAction, defineState } = createAffordances()
