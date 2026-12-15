import { mdHandle } from '@affordances/md/sveltekit'
import { affordancesHandle } from '@affordances/sveltekit/server'
import { sequence, type Handle } from '@sveltejs/kit/hooks'

// the members page's gate, a stand-in for a sign-in: /members redirects to /cart without the cookie member=1. it reads
// the request's own cookie and never skips a sub-request (event.isSubRequest), so md's render of /members.md is gated
const members: Handle = ({ event, resolve }) =>
  event.url.pathname === '/members' && event.cookies.get('member') !== '1'
    ? new Response(null, { status: 303, headers: { location: '/cart' } })
    : resolve(event)

// md first: a page's markdown at its own url (/cart.md, or /cart asked for with Accept: text/markdown), rendered
// through event.fetch, which runs this whole sequence again, so any gate after it holds for the markdown too. then each
// page's graph at its own url, its action calls and /.well-known/affordances.json
export const handle = sequence(mdHandle(), affordancesHandle(), members)
