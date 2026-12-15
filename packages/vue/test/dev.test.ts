// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest'
import { createApp, h } from 'vue'
import { MEDIA_TYPE } from '@affordances/protocol'
import { AffordancesProvider } from '../src/index.ts'
import { AffordancesDevtools } from '../src/dev.ts'

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

test('⌥A toggles the overlay, which reports the page graph, and unmounting removes it', async () => {
  const graph = { v: '0', page: '/', route: '/', entities: {}, actions: [] }
  vi.stubGlobal(
    'fetch',
    async () => new Response(JSON.stringify(graph), { headers: { 'content-type': MEDIA_TYPE } }),
  )
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({
    render: () => h(AffordancesProvider, { path: '/' }, { default: () => h(AffordancesDevtools) }),
  })
  app.mount(container)
  await settle()
  expect(container.querySelector('[data-affordances-devtools]')).toBeNull()
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', altKey: true }))
  expect(container.textContent).toContain('/ · 0 actions')
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', altKey: true }))
  expect(container.querySelector('[data-affordances-devtools]')).toBeNull()
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', altKey: true }))
  app.unmount()
  expect(document.querySelector('[data-affordances-devtools]')).toBeNull()
  vi.unstubAllGlobals()
})

test('outside a provider it says so', () => {
  const app = createApp({ render: () => h(AffordancesDevtools) })
  app.config.warnHandler = () => {}
  expect(() => app.mount(document.createElement('div'))).toThrow(
    '<AffordancesDevtools> needs an <AffordancesProvider>',
  )
})
