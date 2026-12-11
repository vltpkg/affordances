import { Delta, MEDIA_TYPE } from '@affordances/protocol'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { createAffordances, createHandler, type Ctx, redirect } from '../src/index.ts'

// a store whose session is a cookie, as a person's browser sends it
type Session = { id: string }
const { defineAction, defineState } = createAffordances<Session>({
  auth: (request) => {
    const id = /(?:^|;\s*)sid=(\w+)/.exec(request.headers.get('cookie') ?? '')?.[1]
    return id ? { id } : null
  },
})

let carts: Record<string, string[]>
let seen: Ctx[]
beforeEach(() => {
  carts = { a: [] }
  seen = []
})
afterEach(() => vi.restoreAllMocks())

const cart = defineState(({ ctx }) => ({
  items: [...(ctx.session ? (carts[ctx.session.id] ?? []) : [])],
}))

// no expose: a button's action only, never an agent's
const addToCart = defineAction({
  name: 'addToCart',
  description: 'Add an item',
  ui: true,
  input: z.object({ item: z.string() }),
  run: ({ item }, ctx) => {
    seen.push(ctx)
    ;(carts[ctx.session?.id ?? 'anon'] ??= []).push(item)
    return { added: item }
  },
})
// confirm, a guard and a rate limit: agent policy that ui mode doesn't apply
const placeOrder = defineAction({
  name: 'placeOrder',
  description: 'Place the order',
  ui: true,
  input: z.object({}),
  expose: 'confirm',
  guard: () => 'Agents order on weekdays only',
  run: (_, ctx) => {
    seen.push(ctx)
    redirect('/orders')
  },
})
// an agent's action only (not declared for the ui): its guard and rate limit always hold
const restock = defineAction({
  name: 'restock',
  description: 'Restock, agents only',
  input: z.object({}),
  expose: 'session',
  guard: () => 'Restocking is closed',
  run: (_, ctx) => {
    seen.push(ctx)
  },
})
const lookup = defineAction({
  name: 'lookup',
  description: 'Read the cart',
  input: z.object({}),
  expose: 'session',
  run: (_, ctx) => carts[ctx.session!.id],
})

const site = 'https://shop.test'
const manifest = {
  routes: { '/cart': { state: cart, actions: [addToCart, placeOrder, restock, lookup] } },
}
// an adapter's handler, with ui mode on
const make = (options: Partial<Parameters<typeof createHandler>[0]> = {}) =>
  createHandler({
    manifest,
    ui: true,
    rateLimit: () => 60,
    allowedOrigins: ['https://partner.test'],
    ...options,
  })

// a call to /cart as a browser sends it: the session cookie, and whatever headers the case gives
const call = (
  handler: ReturnType<typeof createHandler>,
  body: unknown,
  headers: Record<string, string> = {},
  { url = `${site}/cart`, method = 'POST' }: { url?: string; method?: string } = {},
) =>
  handler(
    new Request(url, {
      method,
      headers: { 'content-type': MEDIA_TYPE, cookie: 'sid=a', ...headers },
      ...(method === 'POST' && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    }),
  )
const ui = { 'x-affordances-via': 'ui' }
const sameOrigin = { ...ui, 'sec-fetch-site': 'same-origin', origin: site }
const add = { action: 'addToCart', input: { item: 'tee' } }

// no response answers with cors grants, or reflects the caller's Origin back
const noCors = (response: Response, origin?: string) => {
  expect(response.headers.get('access-control-allow-origin')).toBeNull()
  expect(response.headers.get('access-control-allow-credentials')).toBeNull()
  if (origin) for (const [, value] of response.headers) expect(value).not.toContain(origin)
}

test('same-origin, marked: an unexposed action runs as the caller, via ui, with its delta', async () => {
  const response = await call(make(), add, sameOrigin)
  expect(response.status).toBe(200)
  expect(response.headers.get('x-affordances-via')).toBe('ui')
  expect(Delta.parse(await response.json())).toEqual({
    ok: true,
    changed: { items: ['tee'] },
    output: { added: 'tee' },
  })
  expect(seen[0]).toMatchObject({ via: 'ui', session: { id: 'a' } })
  noCors(response)
})

test('without Sec-Fetch-Site, an Origin that is the request url origin admits it', async () => {
  const response = await call(make(), add, { ...ui, origin: site })
  expect(response.headers.get('x-affordances-via')).toBe('ui')
  expect(response.status).toBe(200)
})

test("ui mode applies no confirm, guard or rate limit, and a redirect comes back as the delta's", async () => {
  const response = await call(make(), { action: 'placeOrder', input: {} }, sameOrigin)
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ ok: true, redirect: '/orders' })
  expect(seen).toHaveLength(1)
})

test("ui mode still validates, and a name the route doesn't have is not_found, as for an agent", async () => {
  const invalid = await call(make(), { action: 'addToCart', input: {} }, sameOrigin)
  expect(invalid.status).toBe(422)
  expect(invalid.headers.get('x-affordances-via')).toBe('ui')
  const missing = await call(make(), { action: 'nope', input: {} }, sameOrigin)
  const agentMissing = await call(
    make(),
    { action: 'nope', input: {} },
    { authorization: 'Bearer a' },
  )
  expect(missing.status).toBe(404)
  expect(await missing.json()).toEqual(await agentMissing.json())
  expect(seen).toHaveLength(0)
})

test('no enumeration: the graph and a ui delta never list an unexposed action', async () => {
  const graph = await call(
    make(),
    undefined,
    { ...sameOrigin, accept: MEDIA_TYPE },
    { method: 'GET' },
  )
  const names = ((await graph.json()) as { actions: { name: string }[] }).actions.map((a) => a.name)
  expect(names).toEqual(['placeOrder', 'restock', 'lookup'])
  const body = JSON.stringify(await (await call(make(), add, sameOrigin)).json())
  expect(body).not.toContain('addToCart')
})

// each is answered as an agent's call: the marker only asks
const hostile: [string, Record<string, string>, string?][] = [
  [
    'a cross-site form post as text/plain',
    {
      ...ui,
      'sec-fetch-site': 'cross-site',
      origin: 'https://evil.test',
      'content-type': 'text/plain',
    },
  ],
  ['same-site', { ...ui, 'sec-fetch-site': 'same-site', origin: 'https://www.shop.test' }],
  ['Sec-Fetch-Site: none', { ...ui, 'sec-fetch-site': 'none' }],
  // Sec-Fetch-Site decides when it's there, whatever Origin says
  ['same-site with our own Origin', { ...ui, 'sec-fetch-site': 'same-site', origin: site }],
  ['cross-site with our own Origin', { ...ui, 'sec-fetch-site': 'cross-site', origin: site }],
  ['Origin: null', { ...ui, origin: 'null' }],
  ['neither header', ui],
  ['another site, no Sec-Fetch-Site', { ...ui, origin: 'https://evil.test' }],
  [
    'a forged marker, cross-site',
    { ...ui, 'sec-fetch-site': 'cross-site', origin: 'https://evil.test' },
  ],
  ['an allowed origin', { ...ui, origin: 'https://partner.test', 'sec-fetch-site': 'cross-site' }],
  ['an allowed origin, no Sec-Fetch-Site', { ...ui, origin: 'https://partner.test' }],
  [
    'a forwarded host naming the caller',
    {
      ...ui,
      origin: 'https://evil.test',
      'x-forwarded-host': 'evil.test',
      'x-forwarded-proto': 'https',
    },
  ],
]
for (const [name, headers] of hostile)
  test(`${name}: agent rules, never ui mode`, async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const response = await call(make(), add, headers)
    expect(response.headers.get('x-affordances-via')).toBe('agent')
    // an unexposed action is unknown to an agent
    expect(response.status).toBe(404)
    noCors(response, headers.origin)
    expect(seen).toHaveLength(0)
    // and an exposed one meets the cookie Origin check, the session requirement and the rest, as before
    const exposedCall = await call(make(), { action: 'lookup', input: {} }, headers)
    expect(exposedCall.headers.get('x-affordances-via')).toBe('agent')
    // past the cookie Origin check (an allowed origin, or our own), the rate limit answers
    expect(exposedCall.status).toBe(
      [site, 'https://partner.test'].includes(headers.origin ?? '') ? 429 : 401,
    )
    expect(warn).toHaveBeenCalled()
  })

test('simple-request bodies a cross-site form can send never run anything', async () => {
  const handler = make()
  for (const [type, body] of [
    ['application/x-www-form-urlencoded', 'action=addToCart&input=tee'],
    [
      'multipart/form-data; boundary=x',
      '--x\r\nContent-Disposition: form-data; name="action"\r\n\r\naddToCart\r\n--x--',
    ],
    ['text/plain', JSON.stringify(add)],
  ] as const) {
    const response = await call(handler, body, {
      ...ui,
      'content-type': type,
      'sec-fetch-site': 'cross-site',
      origin: 'https://evil.test',
    })
    expect({ type, via: response.headers.get('x-affordances-via') }).toEqual({ type, via: 'agent' })
    expect([401, 404, 422]).toContain(response.status)
  }
  expect(seen).toHaveLength(0)
})

test("a WebMCP tool's call, same-origin but unmarked, gets agent rules: unexposed is unknown, confirm asks", async () => {
  const headers = { 'sec-fetch-site': 'same-origin', origin: site }
  const unexposed = await call(make(), add, headers)
  expect(unexposed.status).toBe(404)
  expect(unexposed.headers.get('x-affordances-via')).toBe('agent')
  const confirm = await call(
    make({ rateLimit: () => true }),
    { action: 'placeOrder', input: {} },
    headers,
  )
  expect(confirm.status).toBe(409)
  expect(seen).toHaveLength(0)
})

test('a GET never runs an action, marked or not', async () => {
  for (const headers of [{ ...sameOrigin, accept: MEDIA_TYPE }, { accept: MEDIA_TYPE }]) {
    const response = await call(make(), undefined, headers, {
      url: `${site}/cart?action=addToCart`,
      method: 'GET',
    })
    expect(response.status).toBe(200)
  }
  expect(seen).toHaveLength(0)
  expect(carts.a).toEqual([])
})

test('a configured origin: behind a proxy (an internal url) its Origin admits; a rebound name never does', async () => {
  const handler = make({ origin: 'https://shop.test' })
  const proxied = await call(
    handler,
    add,
    { ...ui, origin: 'https://shop.test', 'sec-fetch-site': 'same-origin' },
    {
      url: 'http://10.0.0.7:3000/cart',
    },
  )
  expect(proxied.headers.get('x-affordances-via')).toBe('ui')
  expect(proxied.status).toBe(200)
  // Host = Origin = a name that resolves here now: the browser calls it same-origin, and it isn't the site's
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const rebound = await call(
    handler,
    add,
    { ...ui, origin: 'http://evil.test', 'sec-fetch-site': 'same-origin' },
    {
      url: 'http://evil.test/cart',
    },
  )
  expect(rebound.headers.get('x-affordances-via')).toBe('agent')
  expect(rebound.status).toBe(404)
  // and a configured origin wants Origin itself, not just Sec-Fetch-Site
  const bare = await call(handler, add, { ...ui, 'sec-fetch-site': 'same-origin' })
  expect(bare.headers.get('x-affordances-via')).toBe('agent')
  expect(seen).toHaveLength(1)
})

test("a configured origin is the agent path's cookie Origin check too; several can be given", async () => {
  const handler = make({
    origin: ['https://shop.test', 'https://www.shop.test'],
    rateLimit: () => true,
  })
  const internal = { url: 'http://10.0.0.7:3000/cart' }
  expect(
    (
      await call(
        handler,
        { action: 'lookup', input: {} },
        { origin: 'https://www.shop.test' },
        internal,
      )
    ).status,
  ).toBe(200)
  expect(
    (
      await call(
        handler,
        { action: 'lookup', input: {} },
        { origin: 'http://10.0.0.7:3000' },
        internal,
      )
    ).status,
  ).toBe(401)
})

test("without a configured origin, a rebound name is admitted: the url's own origin, as next's server actions do", async () => {
  // the exposure next has too: a rebound page carries none of the site's cookies, so it gets what curl could
  const rebound = await call(
    make(),
    add,
    { ...ui, origin: 'http://evil.test', 'sec-fetch-site': 'same-origin' },
    {
      url: 'http://evil.test/cart',
    },
  )
  expect(rebound.headers.get('x-affordances-via')).toBe('ui')
})

test('development says why a marked call fell back, once per reason', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const handler = make()
  for (let i = 0; i < 2; i += 1) {
    const response = await call(handler, add, { ...ui, 'sec-fetch-site': 'cross-site' })
    expect(response.headers.get('x-affordances-via')).toBe('agent')
  }
  expect(warn).toHaveBeenCalledTimes(1)
  expect(String(warn.mock.calls[0]![0])).toBe(
    '[affordances] a call to addToCart asked for ui mode and runs under agent rules, since its Sec-Fetch-Site is cross-site',
  )
})

test('an agent call is unchanged: the same answer, now saying via: agent', async () => {
  const response = await call(
    make({ rateLimit: () => true }),
    { action: 'lookup', input: {} },
    { origin: site },
  )
  expect(response.status).toBe(200)
  expect(response.headers.get('x-affordances-via')).toBe('agent')
  expect(await response.json()).toEqual({ ok: true, output: [] })
})

test('an action not declared for the ui gets agent rules under forged same-origin headers: its rate limit, then its guard', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const limited = await call(make(), { action: 'restock', input: {} }, sameOrigin)
  expect(limited.status).toBe(429)
  expect(limited.headers.get('x-affordances-via')).toBe('agent')
  const guarded = await call(
    make({ rateLimit: () => true }),
    { action: 'restock', input: {} },
    sameOrigin,
  )
  expect(guarded.status).toBe(409)
  expect(await guarded.json()).toMatchObject({
    error: { code: 'unavailable', message: 'Restocking is closed' },
  })
  expect(seen).toHaveLength(0)
  expect(warn.mock.calls.map(([line]) => String(line))).toContain(
    "[affordances] a call to restock asked for ui mode and runs under agent rules, since its action isn't declared for the UI",
  )
  // and a declared one, the same call, still runs in ui mode
  expect((await call(make(), add, sameOrigin)).headers.get('x-affordances-via')).toBe('ui')
})

test("without the handler's ui option (next's endpoint), a marked call is an agent's, answered as before, with no header", async () => {
  const handler = createHandler({ manifest, rateLimit: () => true })
  for (const body of [add, { action: 'placeOrder', input: {} }, { action: 'lookup', input: {} }]) {
    const marked = await call(handler, body, sameOrigin)
    const plain = await call(handler, body, { 'sec-fetch-site': 'same-origin', origin: site })
    expect({ status: marked.status, body: await marked.json() }).toEqual({
      status: plain.status,
      body: await plain.json(),
    })
    expect(marked.headers.get('x-affordances-via')).toBeNull()
  }
  expect(seen).toHaveLength(0)
})

test('the graph and the site index never say which actions are declared for the ui', async () => {
  const graph = await (
    await call(make(), undefined, { accept: MEDIA_TYPE }, { method: 'GET' })
  ).json()
  const index = await (
    await call(
      make(),
      undefined,
      {},
      { url: `${site}/.well-known/affordances.json`, method: 'GET' },
    )
  ).json()
  for (const json of [graph, index]) expect(JSON.stringify(json)).not.toMatch(/"ui"/)
  expect(JSON.stringify(graph)).toContain('placeOrder')
})
