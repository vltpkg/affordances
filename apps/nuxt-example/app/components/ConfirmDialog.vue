<script setup lang="ts">
import { affordance } from '@affordances/vue'
import { cn } from 'cn'
import { buttonVariants } from '~/utils/ui'

// the dialog an agent's `confirm` action waits on (the TanStack example's, on a native <dialog>): app.vue passes ask()
// as the provider's confirm. a person's own controls never open it
const dialog = ref<HTMLDialogElement>()
const message = ref('')
let resolve: ((ok: boolean) => void) | undefined

const ask = (text: string) =>
  new Promise<boolean>((done) => {
    message.value = text
    resolve = done
    dialog.value?.showModal()
  })

const settle = (ok: boolean) => {
  const done = resolve
  resolve = undefined
  done?.(ok)
  dialog.value?.close()
}

defineExpose({ ask })
</script>

<template>
  <dialog
    ref="dialog"
    aria-labelledby="confirm-title"
    class="m-auto w-full max-w-sm rounded-lg border bg-background p-5 text-foreground shadow-lg backdrop:bg-black/40"
    @close="resolve && settle(false)"
  >
    <h2 id="confirm-title" class="text-base font-semibold tracking-tight">Place this order?</h2>
    <p class="mt-2 text-sm text-pretty">{{ message }}</p>
    <p class="mt-2 text-sm text-muted-foreground">
      An agent on this page asked to do this. Nothing happens unless you approve.
    </p>
    <div class="mt-6 flex justify-end gap-2">
      <button
        type="button"
        :class="cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-9 text-sm')"
        @click="settle(false)"
      >
        Cancel
      </button>
      <button
        type="button"
        v-bind="affordance('placeOrder')"
        :class="cn(buttonVariants({ size: 'lg' }), 'h-9 text-sm')"
        @click="settle(true)"
      >
        Place order
      </button>
    </div>
  </dialog>
</template>
