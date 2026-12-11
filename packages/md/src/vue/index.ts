import {
  defineComponent,
  h,
  toValue,
  type MaybeRefOrGetter,
  type SlotsType,
  type VNodeChild,
} from 'vue'
import { pageMarkdown, type PageMarkdown, type PageMarkdownOptions } from '../client.ts'

// md's markers for vue: each renders the element md/react's does, the same attributes in the same order. render
// functions, not templates: a template's <affordances-md> needs vue's isCustomElement, and without it the production
// server render drops the marker and its children, with no warning. h() with a tag name always writes the element
/** the markers' slots: each takes its content as the default slot */
export type MarkerSlots = SlotsType<{ default?: () => VNodeChild }>

// display: contents keeps the element out of layout; a string, so the server writes it as react does
const marker = (mode: string, attrs: Record<string, unknown>, children: VNodeChild) =>
  h('affordances-md', { 'data-mode': mode, style: 'display:contents', ...attrs }, [children])

// left out of the markdown: promos, chrome inside main, third-party widgets
export const AgentSkip = defineComponent({
  name: 'AgentSkip',
  slots: Object as MarkerSlots,
  setup:
    (_, { slots }) =>
    () =>
      marker('skip', {}, slots.default?.()),
})

// when present, only these subtrees (in document order) become the markdown
export const AgentMain = defineComponent({
  name: 'AgentMain',
  slots: Object as MarkerSlots,
  setup:
    (_, { slots }) =>
    () =>
      marker('main', {}, slots.default?.()),
})

// in the markdown, hidden from people. it must say what the page already shows people: not for cloaking
export const AgentOnly = defineComponent({
  name: 'AgentOnly',
  slots: Object as MarkerSlots,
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
  slots: Object as MarkerSlots,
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
  slots: Object as MarkerSlots,
  setup:
    (props, { slots }) =>
    () =>
      marker('slot', { 'data-name': props.name }, slots.default?.()),
})

export { mdPath, OPEN_IN_MAX, openInHrefs, type PageMarkdownOptions } from '../client.ts'

// a page's markdown twin, for a Copy Page button: @affordances/md/client's pageMarkdown, kept for the current path.
// the path may be a ref or a getter, read on each call; a failed fetch drops the loader, so the retry fetches again
export const usePageMarkdown = (
  path: MaybeRefOrGetter<string>,
  options: PageMarkdownOptions = {},
): PageMarkdown => {
  let cached: { path: string; page: PageMarkdown } | null = null
  const load = (): Promise<string> => {
    const current = toValue(path)
    if (cached?.path !== current) cached = { path: current, page: pageMarkdown(current, options) }
    const held = cached
    return held.page.load().catch((error: unknown) => {
      if (cached === held) cached = null
      throw error
    })
  }
  // the click reports a failure; a failed preload has nobody to tell
  const preload = () => void load().catch(() => {})
  return { load, preload }
}
