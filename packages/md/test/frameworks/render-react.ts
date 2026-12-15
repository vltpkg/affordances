import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as React from '../../src/react/index.ts'
import type { Marker, Node } from './trees.ts'

// md/react's render of a tree, the reference every framework's markers are compared with. apart from render.ts, so a
// test needs no other framework's components to use it
const react: Record<Marker, unknown> = {
  AgentMain: React.AgentMain,
  AgentOnly: React.AgentOnly,
  AgentSkip: React.AgentSkip,
  AgentSlot: React.AgentSlot,
  AgentText: React.AgentText,
}

export const renderReact = (tree: Node) => {
  const node = (n: Node): ReactNode =>
    typeof n === 'string'
      ? n
      : 'tag' in n
        ? createElement(n.tag, null, ...n.children.map(node))
        : createElement(react[n.marker] as never, n.props as never, ...n.children.map(node))
  return renderToStaticMarkup(node(tree))
}
