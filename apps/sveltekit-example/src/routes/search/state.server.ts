import { defineState } from '#lib/affordances.ts'
import { loadSearch } from '#lib/server/search.ts'

export default defineState(({ searchParams }) => loadSearch(searchParams.get('q')?.trim() ?? ''), {
  description: 'Products matching ?q=',
})
