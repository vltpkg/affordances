import { defineState } from '@/lib/affordances'
import { loadSearch } from '@/lib/search'

export default defineState(({ searchParams }) => loadSearch(searchParams.get('q')?.trim() ?? ''), {
  description: 'Products matching ?q=',
})
