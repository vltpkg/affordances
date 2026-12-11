import { affordance } from '@affordances/client'
import { defineComponent, h, type PropType, type SlotsType, type VNodeChild } from 'vue'

export type AffordanceProps = {
  // the action's name: outside Next.js server components there's no defineAction function to read it from
  name: string
  // values this control already fixes, e.g. the product it adds
  input?: Record<string, unknown>
}

// marks the element(s) a person would use for an action, for DOM-reading agents and the dev overlay: the same
// display: contents span as @affordances/react's. v-bind="affordance(name, input)" puts the attributes on a control instead
export const Affordance = defineComponent({
  name: 'Affordance',
  props: {
    name: { type: String, required: true },
    input: Object as PropType<Record<string, unknown>>,
  },
  slots: Object as SlotsType<{ default?: () => VNodeChild }>,
  setup:
    (props, { slots }) =>
    () =>
      h('span', { ...affordance(props.name, props.input), style: 'display:contents' }, [
        slots.default?.(),
      ]),
})
