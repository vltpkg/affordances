import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { regrowsLink, withAffordances } from '../src/config.ts'

const REGROWTH = Symbol.for('affordances.link-regrowth')
const said = globalThis as { [REGROWTH]?: true }

// a project with the given next installed (none for undefined), and a route with a graph unless graph is false
const project = (version: string | undefined, { graph = true } = {}) => {
  const root = mkdtempSync(path.join(tmpdir(), 'next-regrowth-'))
  mkdirSync(path.join(root, 'app', 'cart'), { recursive: true })
  writeFileSync(path.join(root, 'app', 'page.tsx'), 'export default () => null\n')
  if (graph)
    writeFileSync(
      path.join(root, 'app', 'cart', 'state.ts'),
      'export default defineState(() => ({}))\n',
    )
  if (version) {
    mkdirSync(path.join(root, 'node_modules', 'next'), { recursive: true })
    writeFileSync(
      path.join(root, 'node_modules', 'next', 'package.json'),
      JSON.stringify({ name: 'next', version }),
    )
  }
  return root
}

let warn: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  delete said[REGROWTH]
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  warn.mockRestore()
  delete said[REGROWTH]
})
const regrowth = () =>
  warn.mock.calls.filter(([message]: unknown[]) =>
    String(message).includes('another copy of each Link'),
  )

test('affected nexts: 16.0.0 up to, not including, 16.5.0', () => {
  for (const version of ['16.0.0', '16.4.6', '16.5.0-canary.3'])
    expect({ version, affected: regrowsLink(version) }).toEqual({ version, affected: true })
  for (const version of ['16.5.0', '16.5.1', '17.0.0', '15.5.4', undefined])
    expect({ version, affected: regrowsLink(version) }).toEqual({ version, affected: false })
})

test('it warns when a route has a graph, the app uses cacheComponents and runs an affected next', () => {
  withAffordances({ cacheComponents: true }, { root: project('16.4.6') })
  expect(regrowth()).toHaveLength(1)
  const message = String(regrowth()[0]![0])
  expect(message).toContain('Next.js 16.4.6')
  expect(message.indexOf('Upgrade to Next.js 16.5.0 or later')).toBeGreaterThan(-1)
  expect(message.indexOf('Upgrade to Next.js 16.5.0 or later')).toBeLessThan(
    message.indexOf('md({ link: false })'),
  )
})

test('each condition off keeps it quiet: a fixed next, none, no cacheComponents, no graph', () => {
  withAffordances({ cacheComponents: true }, { root: project('16.5.1') })
  withAffordances({ cacheComponents: true }, { root: project(undefined) })
  withAffordances({}, { root: project('16.4.6') })
  withAffordances({ cacheComponents: true }, { root: project('16.4.6', { graph: false }) })
  expect(regrowth()).toHaveLength(0)
})

test('once per process, shared with md()', () => {
  withAffordances({ cacheComponents: true }, { root: project('16.4.6') })
  withAffordances({ cacheComponents: true }, { root: project('16.0.0') })
  expect(regrowth()).toHaveLength(1)
  warn.mockClear()
  delete said[REGROWTH]
  // md() said it first
  said[REGROWTH] = true
  withAffordances({ cacheComponents: true }, { root: project('16.4.6') })
  expect(regrowth()).toHaveLength(0)
})
