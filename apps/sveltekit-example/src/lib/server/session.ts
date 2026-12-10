import type { Cookies } from '@sveltejs/kit'
import { dev } from '$app/env'

// server only: loads and form actions pass their event's cookies in
export const getSessionId = (cookies: Cookies) => cookies.get('sid') ?? null

// sets a sid cookie on first use, with the same attributes as apps/example
export const ensureSession = (cookies: Cookies) => {
  const existing = getSessionId(cookies)
  if (existing) return existing
  const sid = crypto.randomUUID()
  cookies.set('sid', sid, {
    httpOnly: true,
    sameSite: 'lax',
    secure: !dev,
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return sid
}
