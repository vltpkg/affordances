import { createAffordances } from '@affordances/core'
import { MEDIA_TYPE } from '@affordances/protocol'
import { expect, test } from 'vitest'
import { z } from 'zod'
import { createRouteHandler } from '../src/route.ts'

// a page action declared for the ui, as an adapter without server actions would have it
const { defineAction } = createAffordances()
const subscribe = defineAction({
  name: 'subscribe',
  description: 'A button only',
  input: z.object({}),
  ui: true,
  run: () => 'subscribed',
})
const manifest = { routes: { '/': { actions: [subscribe] } } }
const site = 'https://shop.test'
const marked = () =>
  new Request(`${site}/api/affordances/graph`, {
    method: 'POST',
    headers: {
      'content-type': MEDIA_TYPE,
      'x-affordances-via': 'ui',
      'sec-fetch-site': 'same-origin',
      origin: site,
    },
    body: JSON.stringify({ action: 'subscribe', input: {} }),
  })

test("next's endpoint has no ui mode, even given ui and origin past the type: a marked call is an agent's", async () => {
  for (const handler of [
    createRouteHandler({ manifest }),
    createRouteHandler({ manifest, ui: true, origin: site } as never),
  ]) {
    const response = await handler(marked())
    // an unexposed action is unknown to an agent
    expect(response.status).toBe(404)
    expect(response.headers.get('x-affordances-via')).toBeNull()
  }
})
