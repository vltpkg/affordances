<script lang="ts">
  import { affordance } from '@affordances/svelte'
  import { cn } from 'cn'
  import { buttonVariants } from '#lib/ui.ts'

  // the dialog an agent's `confirm` action waits on (the TanStack example's, on a native <dialog>): the provider
  // passes ask() as its confirm. a person's own forms never open it
  let dialog: HTMLDialogElement
  let message = $state('')
  let resolve: ((ok: boolean) => void) | undefined

  export const ask = (text: string) =>
    new Promise<boolean>((done) => {
      message = text
      resolve = done
      dialog.showModal()
    })

  const settle = (ok: boolean) => {
    resolve?.(ok)
    resolve = undefined
    dialog.close()
  }
</script>

<dialog
  bind:this={dialog}
  onclose={() => resolve && settle(false)}
  aria-labelledby="confirm-title"
  class="m-auto w-full max-w-sm rounded-lg border bg-background p-5 text-foreground shadow-lg backdrop:bg-black/40"
>
  <h2 id="confirm-title" class="text-base font-semibold tracking-tight">Place this order?</h2>
  <p class="mt-2 text-sm text-pretty">{message}</p>
  <p class="mt-2 text-sm text-muted-foreground">
    An agent on this page asked to do this. Nothing happens unless you approve.
  </p>
  <div class="mt-6 flex justify-end gap-2">
    <button
      type="button"
      class={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-9 text-sm')}
      onclick={() => settle(false)}
    >
      Cancel
    </button>
    <button
      type="button"
      {...affordance('placeOrder')}
      class={cn(buttonVariants({ size: 'lg' }), 'h-9 text-sm')}
      onclick={() => settle(true)}
    >
      Place order
    </button>
  </div>
</dialog>
