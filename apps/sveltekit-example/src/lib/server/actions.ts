// shell scaffolding: P3-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import { fail } from '@sveltejs/kit'
import type { z } from 'zod'

// the form actions' shared plumbing. kit's csrf check has refused a cross-site form post before any of this runs

// a form post, parsed the way apps/example's actions parse theirs, or the failure the page shows
export const parse = async <T extends z.ZodType>(request: Request, schema: T, invalid: string) => {
  const parsed = schema.safeParse(Object.fromEntries(await request.formData()))
  return parsed.success
    ? ({ ok: true, data: parsed.data as z.infer<T> } as const)
    : ({ ok: false, failure: fail(400, { error: invalid }) } as const)
}

// the store throws when stock can't cover a change; the page shows the message
export const attempt = (run: () => void) => {
  try {
    run()
  } catch (error) {
    return fail(409, { error: error instanceof Error ? error.message : String(error) })
  }
}
