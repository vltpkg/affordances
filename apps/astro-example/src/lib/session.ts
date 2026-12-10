import type { AstroCookies } from 'astro'

// server only: the routes under src/pages/api pass their context.cookies in
export const getSessionId = (cookies: AstroCookies) => cookies.get('sid')?.value ?? null

// sets a sid cookie on first use, with the same attributes as apps/example
export const ensureSession = (cookies: AstroCookies) => {
  const existing = getSessionId(cookies)
  if (existing) return existing
  const sid = crypto.randomUUID()
  cookies.set('sid', sid, {
    httpOnly: true,
    sameSite: 'lax',
    secure: import.meta.env.PROD,
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return sid
}
