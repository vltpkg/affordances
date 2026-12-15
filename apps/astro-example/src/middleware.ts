import { defineMiddleware } from 'astro:middleware'

// the members page's gate. md's middleware runs first and renders a twin through this one, with the caller's
// cookies, so /members.md is gated too
export const onRequest = defineMiddleware((context, next) => {
  if (context.url.pathname === '/members' && context.cookies.get('member')?.value !== '1')
    return context.redirect('/cart')
  return next()
})
