import { defineState } from '#lib/affordances.ts'
import { loadIndex } from '#lib/server/listing.ts'

export default defineState(loadIndex, {
  description:
    'Every product: its lowest in-stock price, options, and whether it is in stock. search finds products by name or category',
})
