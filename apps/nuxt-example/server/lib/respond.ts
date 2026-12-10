// shell scaffolding: P4-graph deletes this with the routes that use it (DECISIONS 4)
import type { H3Event } from 'h3'
import type { z } from 'zod'

// nuxt has no csrf check of its own, so a mutating route runs only for a browser's same-origin request:
// Sec-Fetch-Site: same-origin, or, where a browser doesn't send that header, an Origin equal to the request's
// own. anything else is refused: another site, same-site, Origin: null, or no Origin at all.
// the own origin is the Host header's; x-forwarded-host isn't trusted
export const assertSameOrigin = (event: H3Event) => {
  const site = getRequestHeader(event, 'sec-fetch-site')
  const sameOrigin = site
    ? site === 'same-origin'
    : getRequestHeader(event, 'origin') === getRequestURL(event).origin
  if (!sameOrigin)
    throw createError({ statusCode: 403, statusMessage: 'Cross-site request refused' })
}

// only form bodies, parsed the way apps/example's actions parse theirs
const formType = /^(multipart\/form-data|application\/x-www-form-urlencoded)\b/i

export const readForm = async <T extends z.ZodType>(event: H3Event, schema: T, invalid: string) => {
  if (!formType.test(getRequestHeader(event, 'content-type') ?? ''))
    throw createError({ statusCode: 415, statusMessage: 'Send a form body' })
  const parsed = schema.safeParse(Object.fromEntries(await readFormData(event)))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: invalid })
  return parsed.data as z.infer<T>
}

// the store throws when stock can't cover a change; the page shows the message
export const attempt = <T>(run: () => T) => {
  try {
    return run()
  } catch (error) {
    throw createError({
      statusCode: 409,
      statusMessage: error instanceof Error ? error.message : String(error),
    })
  }
}
