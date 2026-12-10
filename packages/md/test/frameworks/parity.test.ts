import { parseFragment } from 'parse5'
import { afterEach, expect, test } from 'vitest'
import { declines, forcePath, type Path } from '../../src/convert/path.ts'
import { htmlToMarkdown, readPage } from '../../src/index.ts'
import { renderAstro, renderReact, renderVue } from './render.ts'
import { pages } from './trees.ts'

// md's markers on every framework are the element md/react's are: the same tag, attribute names in the same order,
// the same values once parsed, the same children. the bytes can differ, and do: react writes hidden="" and
// data-block="", astro and vue a bare hidden and data-block, and each escapes an attribute's ' < > its own way. so
// what's compared is the parsed element, and what md makes of the page, on both its paths, with the same declines

afterEach(() => {
  forcePath(undefined)
  declines.clear()
})

type Parsed = { tag: string; attrs: [string, string][]; children: (Parsed | string)[] } | string

// the fragment as elements and text; comments (vue's and astro's fragment marks) aren't part of the element
const parse = (html: string) => {
  const walk = (node: any): Parsed[] => {
    if (node.nodeName === '#text') return [node.value]
    if (node.nodeName === '#comment') return []
    const children: (Parsed | string)[] = []
    for (const child of node.childNodes ?? [])
      for (const c of walk(child))
        if (typeof c === 'string' && typeof children.at(-1) === 'string')
          children[children.length - 1] += c
        else children.push(c)
    return [{ tag: node.nodeName, attrs: node.attrs.map((a: any) => [a.name, a.value]), children }]
  }
  return (parseFragment(html) as any).childNodes.flatMap(walk)
}

// what md makes of the page on a path: the result, the slots readPage finds, and why md-core declined, if it did
const read = (html: string, path: Path | undefined) => {
  forcePath(path)
  declines.clear()
  const page = `<html><body>${html}</body></html>`
  const result = htmlToMarkdown(page, { frontmatter: false, slots: { reviews: 'FILLED' } })
  const slots = readPage(page).slots
  return { result, slots, declined: Object.fromEntries(declines) }
}

// what differs between a framework's html and react's: the parsed elements, then md's reading on each path
export const differences = (html: string, reference: string) => {
  const found: string[] = []
  if (JSON.stringify(parse(html)) !== JSON.stringify(parse(reference)))
    found.push('parsed elements')
  for (const path of [undefined, 'core', 'hast'] as const)
    if (JSON.stringify(read(html, path)) !== JSON.stringify(read(reference, path)))
      found.push(`md on ${path ?? 'the default path'}`)
  return found
}

test.each(pages)('astro: $name is react’s element, and reads as react’s does', async ({ tree }) => {
  const reference = renderReact(tree)
  expect(differences(await renderAstro(tree), reference)).toEqual([])
})

test.each(pages)('vue: $name is react’s element, and reads as react’s does', async ({ tree }) => {
  expect(differences(await renderVue(tree), renderReact(tree))).toEqual([])
})

test('the comparison catches one changed character (the positive control)', async () => {
  const { tree } = pages[0]!
  const html = await renderAstro(tree)
  expect(html).toContain('data-md="$48.00"')
  expect(
    differences(html.replace('data-md="$48.00"', 'data-md="$48.01"'), renderReact(tree)),
  ).toEqual(['parsed elements', 'md on the default path', 'md on core', 'md on hast'])
})

test('the bytes differ only as the frameworks serialize, which is why the elements are compared', async () => {
  const { tree } = pages[0]!
  const [astro, react] = [await renderAstro(tree), renderReact(tree)]
  expect(react).toContain('<affordances-md data-mode="only" hidden="">')
  expect(astro).toContain('<affordances-md data-mode="only" hidden>')
  expect(react).toContain('data-md="- M: 8\n- L: 0" data-block="">')
  expect(astro).toContain('data-md="- M: 8\n- L: 0" data-block>')
})

test('the product page converts through astro’s and vue’s markers', async () => {
  const { tree } = pages[0]!
  for (const html of [await renderAstro(tree), await renderVue(tree)])
    expect(read(html, undefined).result.markdown).toBe(
      '# Tee\n\nPrice: $48.00\n\n- M: 8\n- L: 0\n\nSize L is sold out.\n\nFILLED\n',
    )
})

test('vue: the positive control is caught too', async () => {
  const { tree } = pages[0]!
  const html = await renderVue(tree)
  expect(html).toContain('data-md="$48.00"')
  expect(
    differences(html.replace('data-md="$48.00"', 'data-md="$48.01"'), renderReact(tree)),
  ).toEqual(['parsed elements', 'md on the default path', 'md on core', 'md on hast'])
})

test('vue writes bare booleans and its own escapes, the same parsed element', async () => {
  const { tree } = pages[0]!
  const vue = await renderVue(tree)
  expect(vue).toContain('<affordances-md data-mode="only" hidden>')
  expect(vue).toContain('data-md="- M: 8\n- L: 0" data-block>')
  expect(await renderVue({ marker: 'AgentText', props: { md: `it's` }, children: [] })).toContain(
    'data-md="it&#39;s"',
  )
})
