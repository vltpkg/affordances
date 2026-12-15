import { expect, test } from '@playwright/test'
import { getProduct } from '@affordances/example-store/store'
import { has } from '../apps.ts'

// the example's Agent view, a smoke test: the switch shows the page's graph in place of the page, and back
const tee = getProduct('heavyweight-tee')!

test('the Agent view shows the graph at the same url, and switches back', async ({ page }) => {
  test.skip(!has('agent-view'), 'no Agent view on this app yet')
  await page.goto('/products/heavyweight-tee')
  const toggle = page.getByRole('button', { name: 'Agent view' })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  const view = page.getByRole('region', { name: 'Agent view' })
  await expect(view).toContainText('GET /products/heavyweight-tee')
  await expect(view).toContainText('"addToCart"')
  await expect(page.getByRole('heading', { level: 1, name: tee.name })).toBeHidden()

  await toggle.click()
  await expect(view).toBeHidden()
  await expect(page.getByRole('heading', { level: 1, name: tee.name })).toBeVisible()
})
