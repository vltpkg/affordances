import { withMd } from '@affordances/md/tanstack-start'
import handler, { createServerEntry } from '@tanstack/react-start/server-entry'

// md answers a page's markdown at its own url (/cart.md, or /cart asked for with Accept: text/markdown), rendering the
// page through this same fetch, and gives each page its Link
export default createServerEntry({ fetch: withMd(handler.fetch) })
