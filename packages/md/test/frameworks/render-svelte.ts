import { createRawSnippet, type Component } from 'svelte'
import { render } from 'svelte/server'
import * as Svelte from '../../src/svelte/index.ts'
import type { Marker, Node } from './trees.ts'

// each marker's own props differ, and the trees give each the ones it takes, so the map holds them loosely
const loose = (component: unknown) => component as Component<Record<string, unknown>>
const svelte: Record<Marker, Component<Record<string, unknown>>> = {
  AgentMain: loose(Svelte.AgentMain),
  AgentOnly: loose(Svelte.AgentOnly),
  AgentSkip: loose(Svelte.AgentSkip),
  AgentSlot: loose(Svelte.AgentSlot),
  AgentText: loose(Svelte.AgentText),
}

const text = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// svelte's server render of each marker, its children passed as a snippet of the html they render to; the plain
// elements around them are written as the html they are
export const renderSvelte = (tree: Node): string => {
  if (typeof tree === 'string') return text(tree)
  const inner = tree.children.map(renderSvelte).join('')
  if ('tag' in tree) return `<${tree.tag}>${inner}</${tree.tag}>`
  const children = inner ? createRawSnippet(() => ({ render: () => inner })) : undefined
  return render(svelte[tree.marker], { props: { ...tree.props, ...(children && { children }) } })
    .body
}
