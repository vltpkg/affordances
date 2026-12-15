// @affordances/sveltekit: Affordances on SvelteKit, in the app's server code. createAffordances gives the app its
// defineAction and defineState, with the current request from kit's getRequestEvent(), so an action's run can use
// getRequestEvent().cookies; formAction runs an action as a kit form action, the no-JS path. the handle is
// @affordances/sveltekit/server's, and the vite plugin @affordances/sveltekit/vite's
import {
  AFFORDANCES,
  AffordancesError,
  type AffordancesOptions as CoreOptions,
  type Action,
  createAffordances as createCore,
} from '@affordances/core'
import type { ErrorCode } from '@affordances/protocol'
import { fail, redirect as kitRedirect } from '@sveltejs/kit'
import { getRequestEvent } from '$app/server'

export { AffordancesError, redirect, type Ctx, type Manifest } from '@affordances/core'

// src/lib/affordances.ts: export const { defineAction, defineState } = createAffordances({ auth }). an action called
// from server code (a load, a form action) runs as a page's own call does, with kit's request; its redirect() is kit's
// 303, which a form follows with JavaScript on or off
export const createAffordances = <Session = never>(
  options: Pick<CoreOptions<Session>, 'auth'> = {},
) =>
  createCore<Session>({
    ...options,
    request: () => getRequestEvent().request,
    redirect: (to) => kitRedirect(303, to),
  })

// the http status each protocol error answers with, as the endpoint's
const STATUS: Record<ErrorCode, number> = {
  not_found: 404,
  invalid_input: 422,
  unauthorized: 401,
  confirm_required: 409,
  unavailable: 409,
  rate_limited: 429,
  internal: 500,
}

export type FormResult<Output> = { ok: true; output?: Output; message?: string }
// form.error is the message, as a kit form action's usually is, with its code and, for invalid input, the issues
export type FormError = { error: string; code: ErrorCode; issues?: unknown }

// +page.server.ts: export const actions = { addToCart: formAction(addToCart) }. the form's fields are the action's
// input, read and validated as a next server action's form is; it runs as the person's own call (expose, guard, confirm
// and the rate limit are an agent's), and needs no ui: true: the form is what makes it reachable, as a page using a
// server action is on next. kit's own csrf check guards it. an AffordancesError (invalid input, a refusal from run)
// comes back as fail(), the form's error; redirect() in run is kit's 303
export const formAction =
  <Input, Output>(action: Action<Input, Output>) =>
  async (event: { request: Request }) => {
    try {
      const form = await event.request.formData()
      const output = await (action as unknown as (form: FormData) => Promise<Output>)(form)
      const describe = (action as unknown as { [AFFORDANCES]: { message?: unknown } })[AFFORDANCES]
        .message
      // the message from the form's own fields (strings, as the form sent them), or none if it can't read them
      let message: string | undefined
      try {
        if (typeof describe === 'function')
          message = (describe as (args: { input: unknown; output: Output }) => string)({
            input: Object.fromEntries(form),
            output,
          })
      } catch {
        message = undefined
      }
      return {
        ok: true,
        ...(output !== undefined && { output }),
        ...(message && { message }),
      } as FormResult<Output>
    } catch (error) {
      if (!(error instanceof AffordancesError)) throw error
      return fail(STATUS[error.code] ?? 500, {
        error: error.message,
        code: error.code,
        ...(error.issues !== undefined && { issues: error.issues }),
      } satisfies FormError)
    }
  }
