<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { cn } from 'cn'
  import { buttonVariants, type ButtonSize, type ButtonVariant } from '#lib/ui.ts'

  // disabled while its form submits (pending comes from submitting()), so a double click doesn't submit twice
  let {
    pending = false,
    disabled,
    variant,
    size,
    class: className,
    children,
    ...rest
  }: HTMLButtonAttributes & { pending?: boolean; variant?: ButtonVariant; size?: ButtonSize } =
    $props()
</script>

<button
  type="submit"
  disabled={disabled || pending}
  aria-busy={pending || undefined}
  class={cn(buttonVariants({ variant, size }), className)}
  {...rest}
>
  {@render children?.()}
</button>
