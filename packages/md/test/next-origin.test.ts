import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  type Config,
  createLlmsFullHandler,
  createLlmsTxtHandler,
  createMdHandler,
  md,
} from '../src/next/index.ts'
import { ROUTES_ENV } from '../src/next/routes.ts'

// md/next's two origins (intake's ruling, 2026-12-11): the one its links name (md({ site }), AFFORDANCES_ORIGIN, the
// request's own on vercel, else none) and the one it fetches pages from (AFFORDANCES_MD_ORIGIN, else next's own host
// over http:), which never shows in an answer

// what next gives the route: its own host (as next start builds it), with the scheme a caller's X-Forwarded-Proto chose
const asked = 'https://localhost:3000'
const fetchedAt: URL[] = []
beforeEach(() => {
  fetchedAt.length = 0
  vi.stubEnv(ROUTES_ENV, JSON.stringify(['/', '/cart', '/about']))
  vi.stubGlobal('fetch', async (url: URL) => {
    fetchedAt.push(new URL(url))
    if (new URL(url).pathname === '/.well-known/affordances.json')
      return new Response('', { status: 404 })
    // a twin's url, which the app's rewrites send to md's route
    if (new URL(url).pathname.endsWith('.md')) return createMdHandler()(new Request(url))
    return new Response(
      `<html><head><title>Cart</title></head><body><main><h1>Cart</h1><p>See <a href="/about">about</a>.</p></main></body></html>`,
      { headers: { 'content-type': 'text/html' } },
    )
  })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const answers = async () => {
  const twin = await createMdHandler()(new Request(`${asked}/api/affordances/md/cart`))
  const txt = await createLlmsTxtHandler()(new Request(`${asked}/llms.txt`))
  const full = await createLlmsFullHandler()(new Request(`${asked}/llms-full.txt`))
  return {
    twin: { status: twin.status, link: twin.headers.get('link'), text: await twin.text() },
    txt: { status: txt.status, text: await txt.text() },
    full: { status: full.status, text: await full.text() },
  }
}
const origins = (text: string) => [...new Set(text.match(/https?:\/\/[^/)\s"'>]+/g) ?? [])]

test('without a site, every link is relative, said once, and md fetches next over http: whatever scheme the request came with', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { twin, txt, full } = await answers()
  expect([twin.status, txt.status, full.status]).toEqual([200, 200, 200])
  expect(twin.text).toContain('url: "/cart"')
  expect(twin.text).toContain('[about](/about.md)')
  expect(twin.link).toBe('</cart>; rel="canonical"')
  expect(txt.text).toContain('](/cart.md)')
  expect(txt.text).toMatch(/^# This site$/m)
  for (const text of [twin.text, txt.text, full.text]) expect(origins(text)).toEqual([])
  // next's own host, over http: a forged X-Forwarded-Proto can't make md fetch its pages over https
  expect(new Set(fetchedAt.map((url) => url.origin))).toEqual(new Set(['http://localhost:3000']))
  expect(
    warn.mock.calls.filter(([m]) => String(m).includes("md({ site: 'https://shop.example' })")),
  ).toHaveLength(1)
})

test('md({ site }) names the site everywhere, before AFFORDANCES_ORIGIN, with llms-full on one origin', async () => {
  vi.stubEnv('AFFORDANCES_ORIGIN', 'https://public.example')
  const config = md({ root: '/nonexistent-root', site: 'https://shop.example/base/' })({} as Config)
  expect(config.env?.AFFORDANCES_MD_SITE).toBe('https://shop.example')
  vi.stubEnv('AFFORDANCES_MD_SITE', config.env!.AFFORDANCES_MD_SITE!)
  const { twin, txt, full } = await answers()
  expect(twin.text).toContain('url: "https://shop.example/cart"')
  expect(twin.link).toBe('<https://shop.example/cart>; rel="canonical"')
  for (const text of [twin.text, txt.text, full.text])
    expect(origins(text)).toEqual(['https://shop.example'])
  vi.unstubAllEnvs()
  vi.stubEnv(ROUTES_ENV, JSON.stringify(['/', '/cart', '/about']))
  vi.stubEnv('AFFORDANCES_ORIGIN', 'https://public.example/x')
  for (const text of Object.values(await answers()).map((answer) => answer.text))
    expect(origins(text)).toEqual(['https://public.example'])
})

test('AFFORDANCES_MD_ORIGIN is where md fetches, and its value is in no answer, with a site or without', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubEnv('AFFORDANCES_MD_ORIGIN', 'http://internal-next:3000')
  for (const site of [undefined, 'https://shop.example']) {
    if (site) vi.stubEnv('AFFORDANCES_ORIGIN', site)
    fetchedAt.length = 0
    const all = await answers()
    for (const { text } of Object.values(all)) expect(text).not.toContain('internal-next')
    expect(all.twin.link ?? '').not.toContain('internal-next')
    expect(new Set(fetchedAt.map((url) => url.origin))).toEqual(
      new Set(['http://internal-next:3000']),
    )
  }
})

test("on vercel the request's url is the site's, for links and fetches", async () => {
  vi.stubEnv('VERCEL', '1')
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const { twin, txt } = await answers()
  expect(twin.text).toContain(`url: "${asked}/cart"`)
  expect(origins(txt.text)).toEqual([asked])
  expect(new Set(fetchedAt.map((url) => url.origin))).toEqual(new Set([asked]))
  expect(warn).not.toHaveBeenCalled()
})

test('a request whose path starts with //host never makes md link to that host or fetch from it', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubEnv('AFFORDANCES_ORIGIN', 'https://shop.example')
  vi.stubEnv('AFFORDANCES_MD_ORIGIN', 'http://internal-next:3000')
  for (const poisoned of [
    '//evil.example',
    '///evil.example',
    '/.//evil.example',
    '//evil.example:8080',
  ])
    for (const [handler, at] of [
      [createMdHandler(), '/api/affordances/md/cart'],
      [createLlmsTxtHandler(), '/llms.txt'],
      [createLlmsFullHandler(), '/llms-full.txt'],
    ] as const) {
      fetchedAt.length = 0
      const answer = await handler(new Request(`${asked}${poisoned}${at}`))
      const text = await answer.text()
      expect(text).not.toContain('evil.example')
      expect(answer.headers.get('link') ?? '').not.toContain('evil.example')
      for (const url of fetchedAt) expect(url.origin).toBe('http://internal-next:3000')
    }
})

test('a markdown request at //, /// or //?a is no page, answered, never a thrown 500', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubEnv('AFFORDANCES_ORIGIN', 'https://shop.example')
  for (const path of ['//', '///', '//?a=1'])
    for (const [handler, at] of [
      [createMdHandler(), `/api/affordances/md${path}`],
      [createMdHandler(), path],
    ] as const) {
      const answer = await handler(
        new Request(`${asked}${at}`, { headers: { accept: 'text/markdown' } }),
      )
      expect([at, answer.status < 500]).toEqual([at, true])
    }
})
