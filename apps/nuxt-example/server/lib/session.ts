import type { H3Event } from 'h3'

// server only: the api routes pass their event in
export const getSessionId = (event: H3Event) => getCookie(event, 'sid') ?? null

// sets a sid cookie on first use, with the same attributes as apps/example
export const ensureSession = (event: H3Event) => {
  const existing = getSessionId(event)
  if (existing) return existing
  const sid = crypto.randomUUID()
  setCookie(event, 'sid', sid, {
    httpOnly: true,
    sameSite: 'lax',
    secure: !import.meta.dev,
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return sid
}
