import { expect, test, type Page } from '@playwright/test'
import { getProduct } from '@affordances/example-store/store'
import { has } from '../apps.ts'

// a person shopping in the browser
const MEDIA_TYPE = 'application/vnd.affordances+json'
const tee = getProduct('heavyweight-tee')!

const cart = (page: Page) => page.getByRole('banner').getByRole('link', { name: /^Cart/ })

// each call the page makes to the endpoint: what it asked for and how the endpoint ran it
const recordCalls = (page: Page) => {
  const calls: { action: string; marker: string | null; ran: string | undefined }[] = []
  page.on('response', (res) => {
    const req = res.request()
    if (req.method() !== 'POST' || !req.headers()['content-type']?.includes(MEDIA_TYPE)) return
    calls.push({
      action: JSON.parse(req.postData() ?? '{}').action,
      marker: req.headers()['x-affordances-via'] ?? null,
      ran: res.headers()['x-affordances-via'],
    })
  })
  return calls
}

test('a person browses, fills a cart, changes it, and checks out', async ({ page }) => {
  const calls = recordCalls(page)
  await page.goto('/')
  await page.getByRole('link', { name: tee.name }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: tee.name })).toBeVisible()

  await page.getByText('M', { exact: true }).click()
  await page.getByLabel('Quantity').fill('2')
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await expect(cart(page)).toHaveAccessibleName('Cart 2')

  await cart(page).click()
  await page.getByRole('button', { name: `One more ${tee.name}` }).click()
  await expect(page.locator('output')).toHaveText('3')
  await page.getByRole('button', { name: `One fewer ${tee.name}` }).click()
  await expect(page.locator('output')).toHaveText('2')
  await expect(cart(page)).toHaveAccessibleName('Cart 2')

  await page.getByRole('link', { name: 'Check out' }).click()
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page).toHaveURL(/\/account\/orders$/)
  await expect(page.locator('ol > li').first()).toContainText(`2 × ${tee.name}, Size M`)
  await expect(cart(page)).toHaveAccessibleName('Cart')
  // a person's own controls never see a confirm dialog: that's for agents
  expect(await page.getByRole('dialog').count()).toBe(0)

  if (has('form-actions')) {
    // the controls are the framework's own form actions, not the endpoint: no call reaches it
    expect(calls).toEqual([])
  } else if (has('ui')) {
    const ran = calls.map((c) => [c.action, c.marker, c.ran])
    expect(ran).toEqual([
      ['addToCart', 'ui', 'ui'],
      ['updateQuantity', 'ui', 'ui'],
      ['updateQuantity', 'ui', 'ui'],
      ['placeOrder', 'ui', 'ui'],
    ])
  }
})

test('a person removes an item from the cart', async ({ page }) => {
  await page.goto('/products/heavyweight-tee')
  await page.getByText('S', { exact: true }).click()
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await expect(cart(page)).toHaveAccessibleName('Cart 1')

  await cart(page).click()
  await page.getByRole('button', { name: 'Remove' }).click()
  await expect(cart(page)).toHaveAccessibleName('Cart')
  await expect(page.getByRole('heading', { name: tee.name })).toBeHidden()
})

test('a person subscribes from the footer', async ({ page }) => {
  const calls = recordCalls(page)
  await page.goto('/cart')
  const email = page.getByLabel('Email')
  // the server checks the address only where subscribe is an action; a shell's form just thanks the person
  if (has('ui')) {
    await email.fill('a@b')
    await page.getByRole('button', { name: 'Subscribe' }).click()
    await expect(page.getByRole('alert')).toHaveText('Enter a valid email address.')
  }
  await email.fill('ada@example.com')
  await page.getByRole('button', { name: 'Subscribe' }).click()
  await expect(page.getByText('Thanks. You’ll hear from us')).toBeVisible()
  if (has('ui'))
    expect(calls.map((c) => [c.action, c.marker, c.ran])).toEqual([
      ['subscribe', 'ui', 'ui'],
      ['subscribe', 'ui', 'ui'],
    ])
})

test.describe('with JavaScript off', () => {
  test.use({ javaScriptEnabled: false })

  test('a person fills a cart, changes it, removes from it, and checks out, through native forms', async ({
    page,
  }) => {
    test.skip(!has('form-actions'), 'no form actions on this app')
    await page.goto('/products/heavyweight-tee')
    await page.getByText('M', { exact: true }).click()
    await page.getByLabel('Quantity').fill('2')
    await page.getByRole('button', { name: 'Add to cart' }).click()
    await expect(cart(page)).toHaveAccessibleName('Cart 2')

    await page.goto('/products/sticker-sheet')
    await page.getByRole('button', { name: 'Add to cart' }).click()
    await expect(cart(page)).toHaveAccessibleName('Cart 3')

    await page.goto('/cart')
    await page.getByRole('button', { name: `One more ${tee.name}` }).click()
    await expect(page.locator('output').first()).toHaveText('3')
    await page.getByRole('button', { name: `One fewer ${tee.name}` }).click()
    await expect(page.locator('output').first()).toHaveText('2')
    const sticker = page
      .getByRole('listitem')
      .filter({ hasText: 'Sticker Sheet' })
      .getByRole('button', { name: 'Remove' })
    await sticker.click()
    // its cart line is gone (the product can come back below, as an upsell)
    await expect(sticker).toHaveCount(0)
    await expect(cart(page)).toHaveAccessibleName('Cart 2')

    await page.getByRole('link', { name: 'Check out' }).click()
    await page.getByRole('button', { name: 'Place order' }).click()
    // placeOrder's redirect is the form action's 303
    await expect(page).toHaveURL(/\/account\/orders$/)
    await expect(page.locator('ol > li').first()).toContainText(`2 × ${tee.name}, Size M`)
  })

  test('a person browses (and searches, where results render on the server)', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: tee.name }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: tee.name })).toBeVisible()

    if (!has('ssr-search')) return
    await page.getByRole('searchbox', { name: 'Search' }).first().fill('notebook')
    await page.getByRole('searchbox', { name: 'Search' }).first().press('Enter')
    await expect(page).toHaveURL(/\/search\?q=notebook$/)
    await expect(page.getByRole('link', { name: 'Dot Grid Notebook' }).first()).toBeVisible()
  })
})
