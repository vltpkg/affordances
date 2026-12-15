import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { md, regrowsLink } from '../src/next/index.ts'

const REGROWTH = Symbol.for('affordances.link-regrowth')
const said = globalThis as { [REGROWTH]?: true }

// a project with one page and the given next installed (none for undefined)
const project = (version: string | undefined, { page = true } = {}) => {
  const root = mkdtempSync(path.join(tmpdir(), 'md-regrowth-'))
  mkdirSync(path.join(root, 'app'))
  if (page) writeFileSync(path.join(root, 'app', 'page.tsx'), 'export default () => null\n')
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
  for (const version of ['16.0.0', '16.3.8', '16.4.6', '16.5.0-canary.3', '16.5.0-rc.6'])
    expect({ version, affected: regrowsLink(version) }).toEqual({ version, affected: true })
  for (const version of ['16.5.0', '16.5.1', '16.6.0-canary.11', '17.0.0', '15.5.4', '', undefined])
    expect({ version, affected: regrowsLink(version) }).toEqual({ version, affected: false })
})

test('it warns when the app sets Link, uses cacheComponents and runs an affected next', () => {
  md({ root: project('16.4.6') })({ cacheComponents: true })
  expect(regrowth()).toHaveLength(1)
  const [message] = regrowth()[0]!
  expect(message).toContain('Next.js 16.4.6')
  // the upgrade first, md({ link: false }) after it
  expect(String(message).indexOf('Upgrade to Next.js 16.5.0 or later')).toBeGreaterThan(-1)
  expect(String(message).indexOf('Upgrade to Next.js 16.5.0 or later')).toBeLessThan(
    String(message).indexOf('md({ link: false })'),
  )
})

test('a fixed or unaffected next, or none it can read, never warns', () => {
  for (const version of ['16.5.0', '16.5.1', '15.5.4', undefined]) {
    md({ root: project(version) })({ cacheComponents: true })
    expect({ version, warned: regrowth().length }).toEqual({ version, warned: 0 })
  }
})

test('without cacheComponents it never warns', () => {
  md({ root: project('16.4.6') })({})
  md({ root: project('16.4.6') })({ cacheComponents: false })
  expect(regrowth()).toHaveLength(0)
})

test("without a Link of md()'s it never warns: link off, or no pages and no aliases", () => {
  md({ root: project('16.4.6'), link: false })({ cacheComponents: true })
  md({ root: project('16.4.6', { page: false }) })({ cacheComponents: true })
  expect(regrowth()).toHaveLength(0)
  // an alias gets a Link of its own, even without pages
  md({
    root: project('16.4.6', { page: false }),
    aliases: { '/package/:name': '/package/:name' },
  })({ cacheComponents: true })
  expect(regrowth()).toHaveLength(1)
})

test('it says it once per process, and not again after withAffordances said it', () => {
  md({ root: project('16.4.6') })({ cacheComponents: true })
  md({ root: project('16.3.8') })({ cacheComponents: true })
  expect(regrowth()).toHaveLength(1)
  warn.mockClear()
  // withAffordances shares the flag: having said it there, md() stays quiet
  delete said[REGROWTH]
  said[REGROWTH] = true
  md({ root: project('16.4.6') })({ cacheComponents: true })
  expect(regrowth()).toHaveLength(0)
})
