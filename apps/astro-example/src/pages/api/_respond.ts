// shell scaffolding: P2-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import type { z } from 'zod'

// the leading underscore keeps astro from routing this file; it's the routes' shared plumbing

export const json = (body: unknown, status = 200) => Response.json(body, { status })

// only form bodies: astro's checkOrigin refuses those cross-origin, and a json body would slip past it
const formType = /^(multipart\/form-data|application\/x-www-form-urlencoded)\b/i

// a form post, parsed the way apps/example's actions parse theirs, or the response refusing it
export const form = async <T extends z.ZodType>(
  request: Request,
  schema: T,
  invalid: string,
): Promise<z.infer<T> | Response> => {
  if (!formType.test(request.headers.get('content-type') ?? ''))
    return json({ error: 'Send a form body' }, 415)
  const parsed = schema.safeParse(Object.fromEntries(await request.formData()))
  return parsed.success ? (parsed.data as z.infer<T>) : json({ error: invalid }, 400)
}

// the store throws when stock can't cover a change; the island shows the message
export const attempt = (run: () => Response) => {
  try {
    return run()
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : String(error) }, 409)
  }
}
