import { expect, test, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { htmlToMarkdown } from '@affordances/md'
import { AgentMain, AgentText } from '@affordances/md/vue'
import { Affordance, AffordancesProvider, affordance } from '../src/index.ts'

// plain vue, no nuxt and no compilerOptions: the provider renders its children and touches nothing on the server
test('renders on the server without fetching or registering anything', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const html = await renderToString(
    createSSRApp({
      render: () =>
        h(
          AffordancesProvider,
          { path: '/products/tee' },
          {
            default: () =>
              h(AgentMain, null, {
                default: () => [
                  h('h1', 'Tee'),
                  h('p', [
                    'SKUs: ',
                    h(
                      AgentText,
                      { md: 'TEE-S, TEE-M' },
                      { default: () => [h('span', 'TEE-S'), h('span', 'TEE-M')] },
                    ),
                  ]),
                  h(
                    Affordance,
                    { name: 'addToCart', input: { sku: 'TEE-M' } },
                    {
                      default: () => h('button', { type: 'submit' }, 'Add to cart'),
                    },
                  ),
                  h('button', affordance('placeOrder'), 'Place order'),
                ],
              }),
          },
        ),
    }),
  )
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
  expect(html).toContain('data-affordances-action="addToCart"')
  expect(html).toContain('data-affordances-input="{&quot;sku&quot;:&quot;TEE-M&quot;}"')
  expect(html).toContain('style="display:contents"')
  expect(html).toContain('<button data-affordances-action="placeOrder">Place order</button>')
  // md reads the page: the main marker scopes it, the text marker gives its md, and controls aren't content
  const { markdown } = htmlToMarkdown(`<html><body>${html}</body></html>`, { frontmatter: false })
  expect(markdown).toBe('# Tee\n\nSKUs: TEE-S, TEE-M\n')
})
