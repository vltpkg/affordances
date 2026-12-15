<script lang="ts">
  import type { Delta } from '@affordances/protocol'
  import { untrack } from 'svelte'
  import { AffordancesProvider, type Affordances } from '../src/index.ts'
  import { AffordancesDevtools } from '../src/dev.ts'
  import Probe from './Probe.svelte'

  // the provider around a probe, with setters for its props, so a test can change them as a parent would
  let {
    initial,
    devtools = false,
    onReady,
    onControl,
  }: {
    initial: {
      path: string
      onDelta?: (delta: Delta) => void
      confirm?: (message: string) => boolean | Promise<boolean>
    }
    devtools?: boolean
    onReady?: (affordances: Affordances) => void
    onControl?: (control: {
      setPath: (path: string) => void
      setOnDelta: (onDelta: (delta: Delta) => void) => void
    }) => void
  } = $props()

  let path = $state(untrack(() => initial.path))
  let onDelta = $state(untrack(() => initial.onDelta))
  untrack(() =>
    onControl?.({
      setPath: (next) => (path = next),
      setOnDelta: (next) => (onDelta = next),
    }),
  )
</script>

<AffordancesProvider {path} {onDelta} confirm={initial.confirm}>
  <Probe {onReady} />
  {#if devtools}<AffordancesDevtools />{/if}
</AffordancesProvider>
