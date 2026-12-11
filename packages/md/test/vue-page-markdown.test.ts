import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ref } from 'vue'
import { usePageMarkdown } from '../src/vue/index.ts'

let calls: string[]
let respond: () => Response
beforeEach(() => {
  calls = []
  respond = () => new Response('# Tee\n', { headers: { 'content-type': 'text/markdown' } })
  vi.stubGlobal('fetch', async (url: string) => {
    calls.push(url)
    return respond()
  })
})
afterEach(() => vi.unstubAllGlobals())

test('one fetch per path, preload and load alike, and a ref path is read on each call', async () => {
  const path = ref('/products/tee')
  const { load, preload } = usePageMarkdown(path)
  preload()
  expect(await load()).toBe('# Tee\n')
  path.value = '/cart'
  await load()
  await load()
  expect(calls).toEqual(['/products/tee.md', '/cart.md'])
})

test('a getter works too, and a failed fetch is retried on the next load', async () => {
  const { load } = usePageMarkdown(() => '/a')
  respond = () => new Response('', { status: 500 })
  await expect(load()).rejects.toThrow('/a.md: 500')
  respond = () => new Response('# A\n', { headers: { 'content-type': 'text/markdown' } })
  expect(await load()).toBe('# A\n')
  expect(calls).toEqual(['/a.md', '/a.md'])
})

test('a failed preload stays quiet', async () => {
  respond = () => new Response('', { status: 404 })
  expect(usePageMarkdown('/a').preload()).toBeUndefined()
  await vi.waitFor(() => expect(calls).toHaveLength(1))
})
