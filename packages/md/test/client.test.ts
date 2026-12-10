import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { pageMarkdown } from '../src/client.ts'

let respond: () => Response
let calls: { url: string; init: RequestInit }[]
beforeEach(() => {
  calls = []
  respond = () => new Response('# Tee\n', { headers: { 'content-type': 'text/markdown' } })
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return respond()
  })
})
afterEach(() => vi.unstubAllGlobals())

test('one fetch of the twin, for preload and load alike', async () => {
  const { load, preload } = pageMarkdown('/products/tee')
  preload()
  expect(await load()).toBe('# Tee\n')
  await load()
  expect(calls).toEqual([{ url: '/products/tee.md', init: { credentials: 'same-origin' } }])
})

test('the home page is /index.md, and the public page can be asked for', async () => {
  await pageMarkdown('/', { credentials: 'omit' }).load()
  expect(calls).toEqual([{ url: '/index.md', init: { credentials: 'omit' } }])
})

test('refuses an error or a response that is not markdown, and forgets it so the next call retries', async () => {
  const { load } = pageMarkdown('/a')
  respond = () => new Response('<html>', { headers: { 'content-type': 'text/html' } })
  await expect(load()).rejects.toThrow('/a.md: not markdown')
  respond = () => new Response('', { status: 500 })
  await expect(load()).rejects.toThrow('/a.md: 500')
  respond = () =>
    new Response('# A\n', { headers: { 'content-type': 'text/markdown; charset=utf-8' } })
  expect(await load()).toBe('# A\n')
  expect(calls).toHaveLength(3)
})

test('refuses a path on another origin, and never fetches it', async () => {
  for (const path of ['//evil.test/x', 'https://evil.test/x', '/\\evil.test/x'])
    await expect(pageMarkdown(path).load()).rejects.toThrow("not this site's page")
  vi.stubGlobal('location', { origin: 'https://shop.test' })
  await expect(pageMarkdown('https://evil.test/x').load()).rejects.toThrow("not this site's page")
  expect(await pageMarkdown('https://shop.test/x').load()).toBe('# Tee\n')
  expect(calls).toEqual([{ url: 'https://shop.test/x.md', init: { credentials: 'same-origin' } }])
})

test('a failed preload stays quiet', async () => {
  respond = () => new Response('', { status: 404 })
  const { preload } = pageMarkdown('/a')
  expect(preload()).toBeUndefined()
  await vi.waitFor(() => expect(calls).toHaveLength(1))
})

test('needs no framework: the module and what it imports name none', () => {
  for (const file of ['../src/client.ts', '../src/path.ts']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8')
    const imports = [...source.matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1])
    expect(imports.filter((i) => !i!.startsWith('./'))).toEqual([])
  }
})
