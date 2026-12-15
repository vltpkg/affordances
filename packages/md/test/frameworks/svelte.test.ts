import { afterEach, expect, test } from 'vitest'
import { declines, forcePath } from '../../src/convert/path.ts'
import { differences, read } from './compare.ts'
import { renderReact } from './render-react.ts'
import { renderSvelte } from './render-svelte.ts'
import { pages } from './trees.ts'

// md's svelte markers against md/react's, by the agreed parity: the same parsed element, and md reads the page the same
// on both its paths, with the same declines

afterEach(() => {
  forcePath(undefined)
  declines.clear()
})

test.each(pages)('svelte: $name is react’s element, and reads as react’s does', ({ tree }) => {
  expect(differences(renderSvelte(tree), renderReact(tree))).toEqual([])
})

test('svelte: the positive control is caught', () => {
  const { tree } = pages[0]!
  const html = renderSvelte(tree)
  expect(html).toContain('data-md="$48.00"')
  expect(
    differences(html.replace('data-md="$48.00"', 'data-md="$48.01"'), renderReact(tree)),
  ).toEqual(['parsed elements', 'md on the default path', 'md on core', 'md on hast'])
})

test('svelte writes hidden="" and data-block="" as react does, and leaves an attribute\'s \' and > raw', () => {
  const { tree } = pages[0]!
  const svelte = renderSvelte(tree)
  expect(svelte).toContain('<affordances-md data-mode="only" hidden="">')
  expect(svelte).toContain('data-md="- M: 8\n- L: 0" data-block="">')
  expect(
    renderSvelte({ marker: 'AgentText', props: { md: `it's > <b>` }, children: [] }),
  ).toContain(`data-md="it's > &lt;b>"`)
})

test('the product page converts through svelte’s markers', () => {
  expect(read(renderSvelte(pages[0]!.tree), undefined).result.markdown).toBe(
    '# Tee\n\nPrice: $48.00\n\n- M: 8\n- L: 0\n\nSize L is sold out.\n\nFILLED\n',
  )
})
