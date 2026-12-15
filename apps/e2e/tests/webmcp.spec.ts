import { expect, test } from '@playwright/test'
import { formatPrice, getProduct } from '@affordances/example-store/store'
import { has } from '../apps.ts'

// an agent in the browser: the page's actions as WebMCP tools. a stand-in for the browser's document.modelContext
// records each tool the page registers, so the test can call one as an agent would
const MEDIA_TYPE = 'application/vnd.affordances+json'
const notebook = getProduct('dot-grid-notebook')!

type Tool = { execute: (input: unknown, options: object) => Promise<string> }
type Tools = Map<string, Tool>

test.skip(!has('webmcp'), 'no WebMCP tools on this app yet')

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const tools = new Map<string, Tool>()
    Object.assign(window, { recordedTools: tools })
    Object.defineProperty(document, 'modelContext', {
      value: {
        registerTool: (
          tool: Tool & { name: string },
          { signal }: { signal?: AbortSignal } = {},
        ) => {
          tools.set(tool.name, tool)
          signal?.addEventListener('abort', () => {
            if (tools.get(tool.name) === tool) tools.delete(tool.name)
          })
        },
      },
    })
  })
})

test('a tool places an order only after the person approves, and never asks for UI mode', async ({
  page,
}) => {
  const tools = () =>
    page.evaluate(() => [...(window as unknown as { recordedTools: Tools }).recordedTools.keys()])
  const run = (name: string, input: unknown) =>
    page.evaluate(
      ([tool, args]) =>
        (window as unknown as { recordedTools: Tools }).recordedTools
          .get(tool as string)!
          .execute(args, {}),
      [name, input] as const,
    )
  const posts: { action: string; confirm: boolean; marker: string | null; status: number }[] = []
  page.on('response', (res) => {
    const req = res.request()
    if (req.method() !== 'POST' || !req.headers()['content-type']?.includes(MEDIA_TYPE)) return
    const body = JSON.parse(req.postData() ?? '{}')
    posts.push({
      action: body.action,
      confirm: body.confirm ?? false,
      marker: req.headers()['x-affordances-via'] ?? null,
      status: res.status(),
    })
  })

  await page.goto('/products/dot-grid-notebook')
  await expect.poll(tools).toContain('addToCart')
  expect(await tools()).not.toContain('subscribe')
  const added = JSON.parse(await run('addToCart', { sku: notebook.variants[0]!.sku }))
  expect(added.ok).toBe(true)

  await page.goto('/checkout')
  await expect.poll(tools).toContain('placeOrder')
  const placing = run('placeOrder', {})
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(`1 item totalling ${formatPrice(notebook.variants[0]!.price)}`)
  // the endpoint refused it under agent rules first: confirm_required, with no UI marker
  await expect.poll(() => posts.filter((p) => p.action === 'placeOrder').length).toBe(1)
  await dialog.getByRole('button', { name: 'Place order' }).click()
  expect(JSON.parse(await placing)).toMatchObject({ ok: true, redirect: '/account/orders' })
  await expect(page).toHaveURL(/\/account\/orders$/)

  expect(posts).toEqual([
    { action: 'addToCart', confirm: false, marker: null, status: 200 },
    { action: 'placeOrder', confirm: false, marker: null, status: 409 },
    { action: 'placeOrder', confirm: true, marker: null, status: 200 },
  ])
})
