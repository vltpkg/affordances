import { defineState } from '../../server/lib/affordances'
import { loadIndex } from '../../server/lib/listing'

export default defineState(loadIndex, {
  description:
    'Every product: its lowest in-stock price, options, and whether it is in stock. search finds products by name or category',
})
