<script setup lang="ts">
import type { loadOrders } from '../../../server/lib/orders'

// the orders from the page's own state (its graph), each with its time formatted on the server (the storefront route),
// as apps/example's server component does, so hydration can't disagree
const { data: state } = await usePageState<ReturnType<typeof loadOrders>>()
const { data: storefront } = await useFetch('/api/storefront/orders', { key: 'storefront:orders' })
const data = computed(
  () =>
    state.value && {
      orders: state.value.entities.orders.map((order) => ({
        ...order,
        placed: storefront.value?.placed[order.id] ?? '',
      })),
    },
)
useHead({ title: 'Orders · Acme Store' })
</script>

<template>
  <h1 class="text-2xl font-semibold tracking-tight">Orders</h1>
  <p v-if="!data?.orders.length" class="mt-2 text-muted-foreground">
    No orders yet.
    <NuxtLink to="/" class="text-foreground underline underline-offset-4"
      >Browse the index</NuxtLink
    >
  </p>
  <ol v-else class="mt-8 border-t">
    <li
      v-for="order in data.orders"
      :key="order.id"
      class="grid gap-x-6 gap-y-2 border-b py-5 text-sm sm:grid-cols-[10rem_minmax(0,1fr)_auto]"
    >
      <div class="flex justify-between gap-4 sm:block">
        <p class="font-mono">{{ order.id }}</p>
        <time :datetime="order.placedAt" class="text-muted-foreground">{{ order.placed }}</time>
      </div>
      <ul class="text-muted-foreground">
        <li v-for="item in order.items" :key="`${item.name}-${item.variant}`">
          <!-- vue drops the line break between two elements, so the space is explicit -->
          <span class="font-mono text-xs tabular-nums">{{ item.quantity }} ×</span>{{ ' '
          }}<span class="text-foreground">{{ item.name }}</span
          >{{ item.variant ? `, ${item.variant}` : '' }}
        </li>
      </ul>
      <p class="font-mono tabular-nums sm:text-right">{{ order.total }}</p>
    </li>
  </ol>
</template>
