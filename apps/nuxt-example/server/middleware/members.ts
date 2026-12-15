// the members page's gate, a stand-in for a sign-in: /members is a 303 to /cart without the cookie member=1. server
// middleware runs on md's in-process render of the page too (nitro's localFetch), so /members.md is gated the same way
export default defineEventHandler((event) => {
  if (event.path.split('?')[0] === '/members' && getCookie(event, 'member') !== '1')
    return sendRedirect(event, '/cart', 303)
})
