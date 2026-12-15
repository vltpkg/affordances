import { parseFragment } from 'parse5'
import { declines, forcePath, type Path } from '../../src/convert/path.ts'
import { htmlToMarkdown, readPage } from '../../src/index.ts'

// how a framework's markers are compared with md/react's: the parsed element (tag, attribute names in order, decoded
// values, children), and what md makes of the page on its default path and both forced ones, declines included.
// the bytes can differ (a bare hidden, an attribute's ' < > escaped or not), so they aren't what's compared. a test
// using these clears forcePath and declines after each test

type Parsed = { tag: string; attrs: [string, string][]; children: (Parsed | string)[] } | string

// the fragment as elements and text; comments (a framework's fragment marks) aren't part of the element
export const parse = (html: string) => {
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
export const read = (html: string, path: Path | undefined) => {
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
