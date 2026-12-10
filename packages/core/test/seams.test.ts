import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { MEDIA_TYPE } from '@affordances/protocol'
import { expect, test, vi } from 'vitest'
import { z } from 'zod'
import { CodegenError, parseActions, render, routeEntry } from '../src/codegen.ts'
import {
  createAffordances,
  createHandler,
  graphLink,
  invokeFromUi,
  redirect,
  wantsGraph,
} from '../src/index.ts'

const ask = (url: string, headers: Record<string, string> = {}) =>
  wantsGraph(new Request(url, { headers }))
test('wantsGraph: Accept, Content-Type or ?affordances=1, nothing else', () => {
  expect(ask('https://site.test/p', { accept: MEDIA_TYPE })).toBe(true)
  expect(ask('https://site.test/p', { accept: `text/html, ${MEDIA_TYPE};q=0.9` })).toBe(true)
  expect(ask('https://site.test/p', { 'content-type': MEDIA_TYPE })).toBe(true)
  expect(ask('https://site.test/p?affordances=1')).toBe(true)
  expect(ask('https://site.test/p?affordances')).toBe(true)
  expect(ask('https://site.test/p', { accept: 'text/html' })).toBe(false)
  expect(ask('https://site.test/p', { accept: 'application/json' })).toBe(false)
  expect(ask('https://site.test/p?other=1')).toBe(false)
  expect(graphLink).toBe('<?affordances=1>; rel="affordances"')
})

type Session = { id: string }
const auth = vi.fn((request: Request): Session | null => {
  const id = request.headers.get('authorization')?.replace('Bearer ', '')
  return id ? { id } : null
})
const { defineAction } = createAffordances<Session>({ auth })
const rename = defineAction({
  name: 'rename',
  description: 'Rename the list',
  input: z.object({ name: z.string().min(1) }),
  expose: 'public',
  run: ({ name }, ctx) => {
    if (name === 'away') redirect('/elsewhere')
    return { name, by: ctx.session?.id ?? null, via: ctx.via }
  },
})

test('invokeFromUi runs an action as the ui path: validated, with the caller’s session, via ui', async () => {
  const request = new Request('https://site.test/list', {
    headers: { authorization: 'Bearer ada' },
  })
  expect(await invokeFromUi(rename, { name: 'Groceries' }, { request })).toEqual({
    name: 'Groceries',
    by: 'ada',
    via: 'ui',
  })
  // the request read only once the input is valid, as a server action reads next's headers()
  const getRequest = vi.fn(() => request)
  await expect(invokeFromUi(rename, { name: '' }, { request: getRequest })).rejects.toMatchObject({
    code: 'invalid_input',
  })
  expect(getRequest).not.toHaveBeenCalled()
  expect(await invokeFromUi(rename, { name: 'x' }, { request: getRequest })).toMatchObject({
    by: 'ada',
  })
  expect(getRequest).toHaveBeenCalledTimes(1)
  // no request: no session
  expect(await invokeFromUi(rename, { name: 'x' })).toMatchObject({ by: null })
  // redirect() becomes the framework's own
  const frameworkRedirect = vi.fn((to: string): never => {
    throw new Error(`to ${to}`)
  })
  await expect(
    invokeFromUi(rename, { name: 'away' }, { redirect: frameworkRedirect }),
  ).rejects.toThrow('to /elsewhere')
})

test('the server action is invokeFromUi with the ambient request, for input, FormData or useActionState', async () => {
  const request = new Request('https://site.test/list', { headers: { authorization: 'Bearer bo' } })
  const ui = createAffordances<Session>({ auth, request: () => request })
  const action = ui.defineAction({
    name: 'rename',
    description: 'Rename the list',
    input: z.object({ name: z.string() }),
    run: ({ name }, ctx) => ({ name, by: ctx.session?.id, via: ctx.via }),
  })
  const form = new FormData()
  form.set('name', 'Chores')
  form.set('$ACTION_ID_abc', '')
  expect(await action({ name: 'Errands' })).toEqual({ name: 'Errands', by: 'bo', via: 'ui' })
  expect(await action(form)).toEqual({ name: 'Chores', by: 'bo', via: 'ui' })
  expect(await action(undefined, form)).toEqual({ name: 'Chores', by: 'bo', via: 'ui' })
})

test('no http path reaches the ui path: the handler runs every call as an agent’s', async () => {
  const handler = createHandler({ manifest: { routes: { '/list': { actions: [rename] } } } })
  const response = await handler(
    new Request('https://site.test/list', {
      method: 'POST',
      headers: { 'content-type': MEDIA_TYPE, authorization: 'Bearer ada' },
      body: JSON.stringify({ action: 'rename', input: { name: 'Groceries' } }),
    }),
  )
  const body = (await response.json()) as { ok: boolean; output: { via: string } }
  expect(body.ok).toBe(true)
  expect(body.output.via).toBe('agent')
  // and core's handler never names it
  expect(readFileSync(new URL('../src/handler.ts', import.meta.url), 'utf8')).not.toMatch(
    /invokeFromUi/,
  )
})

test('codegen reads a route’s files, with or without a directive, and renders the manifest', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'affordances-codegen-'))
  const actions = path.join(root, 'actions.ts')
  const state = path.join(root, 'state.ts')
  writeFileSync(
    actions,
    "import { defineAction } from 'x'\nexport const add = defineAction({ name: 'add' })\n",
  )
  writeFileSync(state, 'export default defineState(() => ({}))\n')
  expect(parseActions(actions, readFileSync(actions, 'utf8'))).toEqual([
    { local: 'add', name: 'add' },
  ])
  expect(() => parseActions(actions, readFileSync(actions, 'utf8'), 'use server')).toThrow(
    CodegenError,
  )
  const entry = routeEntry(root, '/cart', { state, actions })
  expect(entry).toEqual({
    route: '/cart',
    state: 'state',
    actions: { file: 'actions', exports: [{ local: 'add', name: 'add' }] },
  })
  const code = render([entry], {
    name: 'Shop',
    source: 'src/routes/**/-actions.ts',
    generator: '@affordances/tanstack-start',
    types: '@affordances/core',
    importBase: '../../',
  })
  expect(code)
    .toBe(`// generated by @affordances/tanstack-start from src/routes/**/-actions.ts; don't edit
import type { Manifest } from '@affordances/core'
import state0 from '../../state'
import { add } from '../../actions'

export const manifest = {
  name: "Shop",
  routes: {
    "/cart": { state: state0, actions: [add] },
  },
} satisfies Manifest
`)
})
