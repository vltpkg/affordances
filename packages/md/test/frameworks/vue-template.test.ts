import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { expect, test } from 'vitest'
import { AgentSkip, AgentText } from '../../src/vue/index.ts'

// md's vue markers are render functions: a template's <affordances-md> needs the app's isCustomElement, and without it
// vue's production server render drops the marker and its children, with no warning. h() with a tag name needs no
// option. plain vue here, no nuxt: createSSRApp with no compilerOptions. vue marks its slot fragments with comments
// (<!--[-->), which md reads past
test('plain vue, no isCustomElement: the markers survive the server render', async () => {
  const html = await renderToString(
    createSSRApp({
      render: () => [
        h(AgentSkip, null, { default: () => h('p', 'Promo') }),
        h(AgentText, { md: 'list' }, { default: () => 'shown' }),
      ],
    }),
  )
  expect(html.replace(/<!--[[\]]-->/g, '')).toBe(
    '<affordances-md data-mode="skip" style="display:contents"><p>Promo</p></affordances-md>' +
      '<affordances-md data-mode="text" style="display:contents" data-md="list">shown</affordances-md>',
  )
})
