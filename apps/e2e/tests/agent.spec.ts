import { expect, test, type APIRequestContext } from '@playwright/test'
import { formatPrice, getProduct } from '@affordances/example-store/store'
import { has } from '../apps.ts'

// the page graph, as an agent reads and calls it: no browser, the same urls a person visits
const MEDIA_TYPE = 'application/vnd.affordances+json'
const sticker = getProduct('sticker-sheet')!

// an action call at '/', with the headers a caller sends
const post = (request: APIRequestContext, body: object, headers: Record<string, string>) =>
  request.post('/', {
    headers: { 'content-type': MEDIA_TYPE, ...headers },
    data: JSON.stringify(body),
  })

test.describe('the page graph', () => {
  test.skip(!has('graph'), 'the graph is not on this app yet')

  test('an agent reads a page and shops headless through it', async ({ request, baseURL }) => {
    const read = (path: string) => request.get(path, { headers: { accept: MEDIA_TYPE } })
    // cookie-authenticated calls need an Origin that matches the site
    const call = (path: string, body: object) =>
      request.post(path, {
        headers: { 'content-type': MEDIA_TYPE, origin: baseURL! },
        data: JSON.stringify(body),
      })

    const page = await read('/products/sticker-sheet')
    expect(page.headers()['content-type']).toContain(MEDIA_TYPE)
    const graph = await page.json()
    expect(graph.page).toBe('/products/sticker-sheet')
    expect(graph.actions).toContainEqual(
      expect.objectContaining({ name: 'addToCart', available: true }),
    )

    const added = await call('/products/sticker-sheet', {
      action: 'addToCart',
      input: { sku: sticker.variants[0]!.sku },
    })
    expect(added.status()).toBe(200)
    expect(added.headers()['x-affordances-via']).toBe('agent')
    expect((await added.json()).changed.cart).toEqual({ count: 1 })

    const unconfirmed = await call('/checkout', { action: 'placeOrder', input: {} })
    expect(unconfirmed.status()).toBe(409)
    const pending = await unconfirmed.json()
    expect(pending.error.code).toBe('confirm_required')
    expect(pending.error.message).toContain(
      `1 item totalling ${formatPrice(sticker.variants[0]!.price)}`,
    )

    const placed = await call('/checkout', { action: 'placeOrder', input: {}, confirm: true })
    expect(await placed.json()).toMatchObject({ ok: true, redirect: '/account/orders' })

    const orders = await (await read('/account/orders')).json()
    expect(orders.entities.orders[0].items).toEqual([
      expect.objectContaining({ name: sticker.name, quantity: 1 }),
    ])
  })

  test('the site index lists the pages and their actions', async ({ request }) => {
    const res = await request.get('/.well-known/affordances.json')
    expect(res.status()).toBe(200)
    expect(JSON.stringify(await res.json())).toContain('placeOrder')
  })
})

test.describe('UI mode', () => {
  test.skip(!has('ui'), 'UI mode is not on this app yet')

  // subscribe is declared ui: true with no expose: only the page's own controls can run it
  const subscribe = { action: 'subscribe', input: { email: 'e2e@example.com' } }

  test("the page's own call to a ui: true action runs in UI mode", async ({ request, baseURL }) => {
    const res = await post(request, subscribe, {
      'x-affordances-via': 'ui',
      origin: baseURL!,
      'sec-fetch-site': 'same-origin',
    })
    expect(res.status()).toBe(200)
    expect(res.headers()['x-affordances-via']).toBe('ui')
  })

  test('agents and other sites get agent rules, where subscribe is not found', async ({
    request,
  }) => {
    const agent = await post(request, subscribe, {})
    expect(agent.status()).toBe(404)
    expect(agent.headers()['x-affordances-via']).toBe('agent')

    const forged = await post(request, subscribe, {
      'x-affordances-via': 'ui',
      origin: 'https://evil.test',
      'sec-fetch-site': 'cross-site',
    })
    expect(forged.status()).toBe(404)
    expect(forged.headers()['x-affordances-via']).toBe('agent')
    expect(forged.headers()['access-control-allow-origin']).toBeUndefined()
  })

  test('an action not declared ui: true falls back to agent rules', async ({
    request,
    baseURL,
  }) => {
    const res = await post(
      request,
      { action: 'search', input: { query: 'tee' } },
      { 'x-affordances-via': 'ui', origin: baseURL!, 'sec-fetch-site': 'same-origin' },
    )
    expect(res.status()).toBe(200)
    expect(res.headers()['x-affordances-via']).toBe('agent')
  })

  test('the graph never lists subscribe', async ({ request }) => {
    const graph = await (await request.get('/', { headers: { accept: MEDIA_TYPE } })).json()
    expect(graph.actions.map((a: { name: string }) => a.name)).not.toContain('subscribe')
  })
})
