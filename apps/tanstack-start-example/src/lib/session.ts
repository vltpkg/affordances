import { getCookie, setCookie } from '@tanstack/react-start/server'

// server only: call these inside server function handlers, where the request's cookies are in scope
export const getSessionId = () => getCookie('sid') ?? null

// sets a sid cookie on first use, with the same attributes as apps/example
export const ensureSession = () => {
  const existing = getCookie('sid')
  if (existing) return existing
  const sid = crypto.randomUUID()
  setCookie('sid', sid, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return sid
}
