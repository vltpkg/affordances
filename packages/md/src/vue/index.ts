import { defineComponent, h, type SlotsType, type VNodeChild } from 'vue'

// md's markers for vue: each renders the element md/react's does, the same attributes in the same order. render
// functions, not templates: a template's <affordances-md> needs vue's isCustomElement, and without it the production
// server render drops the marker and its children, with no warning. h() with a tag name always writes the element
type Children = SlotsType<{ default?: () => VNodeChild }>

// display: contents keeps the element out of layout; a string, so the server writes it as react does
const marker = (mode: string, attrs: Record<string, unknown>, children: VNodeChild) =>
  h('affordances-md', { 'data-mode': mode, style: 'display:contents', ...attrs }, [children])

// left out of the markdown: promos, chrome inside main, third-party widgets
export const AgentSkip = defineComponent({
  name: 'AgentSkip',
  slots: Object as Children,
  setup:
    (_, { slots }) =>
    () =>
      marker('skip', {}, slots.default?.()),
})

// when present, only these subtrees (in document order) become the markdown
export const AgentMain = defineComponent({
  name: 'AgentMain',
  slots: Object as Children,
  setup:
    (_, { slots }) =>
    () =>
      marker('main', {}, slots.default?.()),
})

// in the markdown, hidden from people. it must say what the page already shows people: not for cloaking
export const AgentOnly = defineComponent({
  name: 'AgentOnly',
  slots: Object as Children,
  // hidden, not display: contents, which would override it and show it
  setup:
    (_, { slots }) =>
    () =>
      h('affordances-md', { 'data-mode': 'only', hidden: true }, [slots.default?.()]),
})

// people see children; the markdown gets `md`, verbatim (inline, or as its own block with `block`)
export const AgentText = defineComponent({
  name: 'AgentText',
  props: { md: { type: String, required: true }, block: Boolean },
  slots: Object as Children,
  setup:
    (props, { slots }) =>
    () =>
      marker(
        'text',
        { 'data-md': props.md, ...(props.block && { 'data-block': '' }) },
        slots.default?.(),
      ),
})

// people see children; the markdown gets what markdown.ts's `slots` export returns for `name` (its own block), or the
// children when nothing fills it. one name per page: a name rendered twice is filled nowhere
export const AgentSlot = defineComponent({
  name: 'AgentSlot',
  props: { name: { type: String, required: true } },
  slots: Object as Children,
  setup:
    (props, { slots }) =>
    () =>
      marker('slot', { 'data-name': props.name }, slots.default?.()),
})
