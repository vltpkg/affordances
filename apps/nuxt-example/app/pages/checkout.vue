<script setup lang="ts">
import { affordance } from '@affordances/vue'
import type { CartState } from '../../server/lib/cart'

// the cart to be ordered, from the page's own state (its graph)
const { data: state } = await usePageState<CartState>()
const data = computed(() => state.value?.entities)
useHead({ title: 'Checkout · Acme Store' })

const reassurance = [
  ['Delivery', 'Free standard shipping. Dispatched within 2 business days, arriving in 3–5.'],
  ['Returns', 'Free within 30 days of delivery for unused items.'],
  ['Payment', 'Encrypted and processed securely. We never store card details.'],
  ['Questions', 'hello@affordsupply.example, answered within a day.'],
]

const short = computed(() => data.value?.cart.items.find((i) => i.quantity > i.stock))
// a person's own submit runs placeOrder in UI mode, with no confirm; its redirect to the orders is followed by the
// provider's onDelta (app.vue), after the refetch that clears the header's count
const { pending, error, submit } = useUiCall()
const place = (event: SubmitEvent) => submit(event, 'placeOrder')
</script>

<template>
  <h1 class="text-2xl font-semibold tracking-tight">Checkout</h1>
  <p v-if="!data?.cart.count" class="mt-2 text-muted-foreground">
    Nothing to check out yet.
    <NuxtLink to="/" class="text-foreground underline underline-offset-4"
      >Browse the index</NuxtLink
    >
  </p>
  <div v-else class="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_16rem] md:gap-12">
    <div>
      <h2 id="order-summary" class="text-sm font-medium">Order summary</h2>
      <ul aria-labelledby="order-summary" class="mt-3 border-t text-sm">
        <li
          v-for="item in data.cart.items"
          :key="item.sku"
          class="flex items-baseline justify-between gap-4 border-b py-3"
        >
          <div class="min-w-0">
            <p class="font-medium">{{ item.name }}</p>
            <p class="text-muted-foreground">
              {{ item.variant ? `${item.variant}, ` : ''
              }}<span class="font-mono text-xs tabular-nums"
                >{{ item.quantity }} × {{ item.price }}</span
              >
            </p>
          </div>
          <p class="font-mono tabular-nums">{{ item.total }}</p>
        </li>
      </ul>
      <div class="mt-4">
        <Totals :count="data.cart.count" :total="data.cart.subtotal" />
      </div>
      <form v-bind="affordance('placeOrder')" class="mt-8" @submit.prevent="place">
        <SubmitButton :pending="pending" size="lg" class="h-9 w-full text-sm" :disabled="!!short">
          Place order
        </SubmitButton>
      </form>
      <p class="mt-3 text-sm text-muted-foreground" :role="error ? 'alert' : undefined">
        <template v-if="error">{{ error }}</template>
        <template v-else-if="short">
          Only {{ short.stock }} left of {{ short.name }}. Change the quantity in your cart.
        </template>
        <template v-else>
          This is a demo store. Placing an order reserves the stock, and nothing ships.
        </template>
      </p>
      <NuxtLink
        to="/cart"
        class="mt-6 inline-block rounded-sm text-sm text-muted-foreground outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        Return to cart
      </NuxtLink>
    </div>
    <aside aria-label="Delivery and returns" class="self-start text-sm">
      <dl class="space-y-4">
        <div v-for="[term, detail] in reassurance" :key="term">
          <dt class="font-medium">{{ term }}</dt>
          <dd class="mt-0.5 text-pretty text-muted-foreground">{{ detail }}</dd>
        </div>
      </dl>
    </aside>
  </div>
</template>
