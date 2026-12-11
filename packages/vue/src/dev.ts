import { mountDevtools } from '@affordances/client/dev'
import { defineComponent, h, inject, onMounted, onUnmounted, ref, watch } from 'vue'
import { CLIENT } from './provider.ts'

// dev only: ⌥A outlines every affordance on the page with its action name and availability, and shows the last delta.
// the overlay mounts in the browser, once this is
export const AffordancesDevtools = defineComponent({
  name: 'AffordancesDevtools',
  props: { shortcut: { type: String, default: 'KeyA' } },
  setup(props) {
    const affordances = inject(CLIENT, null)
    if (!affordances)
      throw new Error('<AffordancesDevtools> needs an <AffordancesProvider> above it')
    // the overlay is fixed, so this only holds it in the tree
    const host = ref<HTMLSpanElement>()
    let unmount: (() => void) | undefined
    const mount = () => {
      unmount?.()
      unmount = mountDevtools(affordances, { shortcut: props.shortcut, container: host.value! })
    }
    onMounted(mount)
    // a new shortcut remounts it, as React's effect does
    watch(() => props.shortcut, mount)
    onUnmounted(() => unmount?.())
    return () => h('span', { ref: host, style: 'display:contents' })
  },
})
