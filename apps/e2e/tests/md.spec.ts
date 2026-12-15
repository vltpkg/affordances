import { expect, test, type APIResponse } from '@playwright/test'
import { getProduct, listProducts } from '@affordances/example-store/store'
import { app, has } from '../apps.ts'

// md, as an agent reading the site: every page's markdown twin, at its .md url and by content negotiation
const markdown = 'text/markdown; charset=utf-8'
const tee = getProduct('heavyweight-tee')!
const twin = (path: string) => (path === '/' ? '/index.md' : `${path}.md`)
// a redirect's target path
const location = (res: APIResponse) => new URL(res.headers()['location']!, 'http://x').pathname

test.describe('md', () => {
  test.skip(!has('md'), 'md is not on this app yet')

  test('a product page reads as markdown, with its markers applied', async ({ request }) => {
    const res = await request.get('/products/heavyweight-tee.md')
    expect(res.status()).toBe(200)
    // a prerendered twin is a file, served with whatever charset the host gives it
    expect(res.headers()['content-type']).toMatch(/^text\/markdown/)
    const text = await res.text()
    expect(text).toContain(`# ${tee.name}`)
    // the SKU row is an AgentText marker: the skus, comma-separated, in place of the swatches
    expect(text).toContain(tee.variants.map((v) => v.sku).join(', '))
  })

  for (const path of app().onDemand) {
    test(`on demand, ${path}: its twin, Accept negotiation and the Link header`, async ({
      request,
    }) => {
      const viaSuffix = await request.get(twin(path))
      expect(viaSuffix.status()).toBe(200)
      expect(viaSuffix.headers()['content-type']).toBe(markdown)

      const viaAccept = await request.get(path, { headers: { accept: 'text/markdown' } })
      expect(viaAccept.status()).toBe(200)
      expect(viaAccept.headers()['content-type']).toBe(markdown)
      expect(await viaAccept.text()).toBe(await viaSuffix.text())

      const html = await request.get(path)
      expect(html.headers()['content-type']).toContain('text/html')
      expect(html.headers()['link']).toContain(
        `<${twin(path)}>; rel="alternate"; type="text/markdown"`,
      )
      expect(html.headers()['vary']?.toLowerCase()).toContain('accept')
    })
  }

  for (const path of app().prerendered) {
    test(`prerendered, ${path}: its twin, and the <link> in its head`, async ({ request }) => {
      const res = await request.get(twin(path))
      expect(res.status()).toBe(200)
      expect(res.headers()['content-type']).toContain('text/markdown')
      // a twin written at build can't know the serving origin: its links are relative, or on an origin the app
      // configured itself, never the build's localhost or sveltekit's prerender placeholder
      const builtAt = /^https?:\/\/(localhost|127\.0\.0\.1|sveltekit-prerender)(:\d+)?$/
      const origins = [...(await res.text()).matchAll(/https?:\/\/[^\s)\]>"'<]+/g)].map(
        (m) => new URL(m[0]).origin,
      )
      const unconfigured = origins.filter((o) => builtAt.test(o) && o !== app().configuredOrigin)
      expect(unconfigured, `${twin(path)} names a build-time origin`).toEqual([])
      const html = await (await request.get(path)).text()
      expect(html).toContain(`href="${twin(path)}"`)
      expect(html).toMatch(/<link[^>]+rel="alternate"[^>]+type="text\/markdown"/)
    })
  }

  test('llms.txt lists the products, and llms-full.txt has their text', async ({ request }) => {
    const index = await request.get('/llms.txt')
    expect(index.status()).toBe(200)
    const list = await index.text()
    for (const product of listProducts()) expect(list).toContain(`/products/${product.slug}.md`)

    const full = await request.get('/llms-full.txt')
    expect(full.status()).toBe(200)
    expect(await full.text()).toContain(tee.description)
    // llms-full renders each page with no cookie, so a gated page's text never reaches it
    if (has('members')) expect(await full.text()).not.toContain('Early access')
  })
})

test('every absolute link in llms.txt and llms-full.txt is on the expected origin', async ({
  request,
  baseURL,
}) => {
  test.skip(!has('md'), 'md is not on this app yet')
  // the origin the suite serves the app on (a non-default host and port, so a default can't pass by accident), or the
  // one the app configured as its own
  const expected = app().canonicalOrigin ?? new URL(baseURL!).origin
  for (const file of ['/llms.txt', '/llms-full.txt']) {
    const text = await (await request.get(file)).text()
    const origins = [...text.matchAll(/https?:\/\/[^\s)\]>"'<]+/g)].map((m) => new URL(m[0]).origin)
    expect(origins.length, `${file} has absolute links`).toBeGreaterThan(0)
    expect([...new Set(origins)], file).toEqual([expected])
  }
})

test.describe('a gated page', () => {
  test.skip(!has('members'), 'no members page on this app yet')

  test('without the cookie, the page and its twin both redirect', async ({ request }) => {
    const page = await request.get('/members', { maxRedirects: 0 })
    expect(page.status()).toBeGreaterThanOrEqual(300)
    expect(page.status()).toBeLessThan(400)
    expect(location(page)).toBe('/cart')

    const twinRes = await request.get('/members.md', { maxRedirects: 0 })
    expect(twinRes.status()).toBeGreaterThanOrEqual(300)
    expect(twinRes.status()).toBeLessThan(400)
    expect(await twinRes.text()).not.toContain('Early access')

    const negotiated = await request.get('/members', {
      headers: { accept: 'text/markdown' },
      maxRedirects: 0,
    })
    expect(negotiated.status()).toBeGreaterThanOrEqual(300)
    expect(await negotiated.text()).not.toContain('Early access')
  })

  test('with the cookie, the twin is the page', async ({ request }) => {
    const res = await request.get('/members.md', { headers: { cookie: 'member=1' } })
    expect(res.status()).toBe(200)
    const text = await res.text()
    expect(text).toContain('# Members')
    expect(text).toContain('Early access')
  })
})
