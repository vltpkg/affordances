import { mdHandle } from '@affordances/md/sveltekit'
import { sequence } from '@sveltejs/kit/hooks'

// md first: a page's markdown at its own url (/cart.md, or /cart asked for with Accept: text/markdown), rendered
// through event.fetch, which runs this whole sequence again, so any gate after it holds for the markdown too
export const handle = sequence(mdHandle())
