<script setup lang="ts">
import { cn } from 'cn'
import { buttonVariants, type ButtonSize, type ButtonVariant } from '~/utils/ui'

// disabled while its form submits (pending comes from useUiCall), so a double click doesn't submit twice
const props = defineProps<{
  pending?: boolean
  disabled?: boolean
  variant?: ButtonVariant
  size?: ButtonSize
  class?: string
}>()
</script>

<template>
  <button
    type="submit"
    :disabled="disabled || pending"
    :aria-busy="pending || undefined"
    :class="cn(buttonVariants({ variant, size }), props.class)"
  >
    <slot />
  </button>
</template>
