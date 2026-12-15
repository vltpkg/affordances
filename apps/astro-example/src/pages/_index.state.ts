import { defineState } from '@/lib/affordances'
import { loadIndex } from '@/lib/listing'

export default defineState(loadIndex, {
  description:
    'Every product: its lowest in-stock price, options, and whether it is in stock. search finds products by name or category',
})
