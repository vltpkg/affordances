import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import { createElement, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createSSRApp, h, type VNodeChild } from 'vue'
import { renderToString } from 'vue/server-renderer'
import * as Astro from '../../src/astro/index.ts'
import * as React from '../../src/react/index.ts'
import * as Vue from '../../src/vue/index.ts'
import type { Marker, Node } from './trees.ts'

const react: Record<Marker, unknown> = {
  AgentMain: React.AgentMain,
  AgentOnly: React.AgentOnly,
  AgentSkip: React.AgentSkip,
  AgentSlot: React.AgentSlot,
  AgentText: React.AgentText,
}
const vue = {
  AgentMain: Vue.AgentMain,
  AgentOnly: Vue.AgentOnly,
  AgentSkip: Vue.AgentSkip,
  AgentSlot: Vue.AgentSlot,
  AgentText: Vue.AgentText,
}
const astro = {
  AgentMain: Astro.AgentMain,
  AgentOnly: Astro.AgentOnly,
  AgentSkip: Astro.AgentSkip,
  AgentSlot: Astro.AgentSlot,
  AgentText: Astro.AgentText,
}

// each framework renders a tree with its own renderer and md's markers for it

export const renderReact = (tree: Node) => {
  const node = (n: Node): ReactNode =>
    typeof n === 'string'
      ? n
      : 'tag' in n
        ? createElement(n.tag, null, ...n.children.map(node))
        : createElement(react[n.marker] as never, n.props as never, ...n.children.map(node))
  return renderToStaticMarkup(node(tree))
}

// plain vue, no nuxt: createSSRApp and renderToString, with no compilerOptions (no isCustomElement)
export const renderVue = (tree: Node) => {
  const node = (n: Node): VNodeChild =>
    typeof n === 'string'
      ? n
      : 'tag' in n
        ? h(n.tag, null, n.children.map(node))
        : h(vue[n.marker] as never, n.props ?? {}, { default: () => n.children.map(node) })
  return renderToString(createSSRApp({ render: () => node(tree) }))
}

const text = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// the container renders one component, with its slot as html: a marker's children are rendered first, by the same
// renderer, and the plain elements around them are written as the html they are
export const renderAstro = async (tree: Node) => {
  const container = await AstroContainer.create()
  const node = async (n: Node): Promise<string> => {
    if (typeof n === 'string') return text(n)
    const inner = (await Promise.all(n.children.map(node))).join('')
    if ('tag' in n) return `<${n.tag}>${inner}</${n.tag}>`
    return container.renderToString(astro[n.marker], {
      props: n.props ?? {},
      slots: inner ? { default: inner } : {},
    })
  }
  return node(tree)
}
