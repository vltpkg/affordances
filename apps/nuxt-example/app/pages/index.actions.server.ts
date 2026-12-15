import { z } from 'zod'
import { formatPrice, searchProducts, subscribe } from '@affordances/example-store/store'
import { defineAction } from '../../server/lib/affordances'
import { listing } from '../../server/lib/listing'

export const search = defineAction({
  name: 'search',
  description:
    "Search the catalog by name, category, or description. Every word must match. Returns the matching products with each variant's SKU and stock, so addToCart on the product's page can follow without opening it.",
  input: z.object({ query: z.string().trim().min(1).max(100) }),
  expose: 'public',
  readOnly: true,
  effects: [],
  // each result carries its variants: the next step is usually adding one, and that needs a SKU
  run: ({ query }) => ({
    results: searchProducts(query).map((product) => ({
      ...listing(product),
      variants: product.variants.map((v) => ({
        sku: v.sku,
        label: v.label,
        price: formatPrice(v.price),
        inStock: v.stock > 0,
      })),
    })),
  }),
  message: ({ input, output }) =>
    `${output.results.length} ${output.results.length === 1 ? 'result' : 'results'} for “${input.query}”`,
})

// the footer's newsletter form: a person's own button, never an agent's (no expose), so it runs only in ui mode
export const subscribeToNewsletter = defineAction({
  name: 'subscribe',
  ui: true,
  description: 'Subscribe an email address to the newsletter. Records it; the demo sends no mail.',
  input: z.object({ email: z.email().max(254) }),
  effects: [],
  run: ({ email }) => ({ subscribed: subscribe(email) }),
  message: ({ output }) =>
    output.subscribed
      ? 'Subscribed. No mail is sent: this is a demo store.'
      : 'Already subscribed.',
})
