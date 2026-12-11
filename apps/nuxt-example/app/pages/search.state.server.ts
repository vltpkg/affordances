import { defineState } from '../../server/lib/affordances'
import { loadSearch } from '../../server/lib/search'

export default defineState(({ searchParams }) => loadSearch(searchParams.get('q')?.trim() ?? ''), {
  description: 'Products matching ?q=',
})
