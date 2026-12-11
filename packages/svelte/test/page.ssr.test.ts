import { expect, test, vi } from 'vitest'
import { render } from 'svelte/server'
import { htmlToMarkdown } from '@affordances/md'
import Page from './Page.svelte'

// svelte's server render of a page using the binding and md/svelte's markers: the provider renders its children and
// touches nothing (effects don't run on the server), and md reads the page
test('renders on the server without fetching or registering, and md reads it', () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const { body } = render(Page)
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
  expect(body).toContain('data-affordances-action="addToCart"')
  expect(body).toContain('data-affordances-input="{&quot;sku&quot;:&quot;TEE-M&quot;}"')
  expect(body).toContain('style="display:contents"')
  expect(body).toContain('<button data-affordances-action="placeOrder">Place order</button>')
  const { markdown } = htmlToMarkdown(`<html><body>${body}</body></html>`, { frontmatter: false })
  expect(markdown).toBe('# Tee\n\nSKUs: TEE-S, TEE-M\n')
})

test('getAffordances outside a provider says so', async () => {
  const { default: Probe } = await import('./Probe.svelte')
  // render is lazy: the component runs when the body is read
  expect(() => render(Probe).body).toThrow('needs an <AffordancesProvider>')
})

test("outside a component's initialisation, svelte's own error comes through", async () => {
  const { getAffordances } = await import('../src/index.ts')
  expect(() => getAffordances()).toThrow('lifecycle_outside_component')
})
