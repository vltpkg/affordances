import { expect, test } from '@playwright/test'
import { has } from '../apps.ts'

// an app's read-only storefront routes (the page-only data its state leaves out): they never start a session, set a
// cookie or answer another site's page with CORS
const routes = [
  '/api/storefront/shell',
  '/api/storefront/home',
  '/api/storefront/cart',
  '/api/storefront/products/heavyweight-tee',
  '/api/storefront/search?q=tee',
  '/api/storefront/orders',
]

test('the storefront routes set no cookie and send no CORS headers', async ({ request }) => {
  test.skip(!has('storefront'), 'no storefront routes on this app')
  for (const path of routes) {
    const res = await request.get(path, { headers: { origin: 'https://evil.test' } })
    expect(res.status(), path).toBe(200)
    expect(res.headers()['set-cookie'], path).toBeUndefined()
    expect(res.headers()['access-control-allow-origin'], path).toBeUndefined()
  }
})
