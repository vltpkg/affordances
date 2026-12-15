import { AffordancesError, createAffordances } from '@affordances/sveltekit'

// an agent sends `Authorization: Bearer <sid>`; a browser sends the sid cookie
const auth = (request: Request) => {
  const bearer = request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1]
  const cookie = request.headers.get('cookie')?.match(/(?:^|;\s*)sid=([^;]+)/)?.[1]
  const id = bearer ?? cookie
  return id ? { id } : null
}

export const { defineAction, defineState } = createAffordances<{ id: string }>({ auth })

// the store throws when stock can't cover a change: as the person's own call (a form, or a page's), that's the action's
// answer, an unavailable with the store's message, which a form shows (form.error) and the endpoint answers 409 with
export const attempt = <T>(run: () => T): T => {
  try {
    return run()
  } catch (error) {
    throw new AffordancesError(
      'unavailable',
      error instanceof Error ? error.message : String(error),
    )
  }
}
