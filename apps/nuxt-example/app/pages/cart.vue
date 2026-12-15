<script setup lang="ts">
import { affordance } from '@affordances/vue'
import { MinusIcon, PlusIcon } from '@lucide/vue'
import { cn } from 'cn'
import type { CartState } from '../../server/lib/cart'
import { buttonVariants } from '~/utils/ui'

// the cart from the page's own state (its graph), and what it upsells from the storefront route
const { data: state } = await usePageState<CartState>()
const { data: storefront } = await useFetch('/api/storefront/cart', { key: 'storefront:cart' })
const data = computed(
  () => state.value && { ...state.value.entities, upsell: storefront.value?.upsell ?? [] },
)
useHead({ title: 'Cart · Acme Store' })

// one for all the cart's forms: while one change runs, the others wait for its fresh state
const { pending, error, submit } = useUiCall()

const slugOf = (href: string) => href.split('/').at(-1)!
</script>

<template>
  <div class="flex items-baseline justify-between gap-4">
    <h1 class="text-2xl font-semibold tracking-tight">Cart</h1>
    <NuxtLink
      to="/"
      class="rounded-sm text-sm text-muted-foreground underline-offset-4 outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
    >
      Continue shopping
    </NuxtLink>
  </div>
  <p v-if="error" role="alert" class="mt-4 text-sm text-destructive">{{ error }}</p>
  <p v-if="!data?.cart.count" class="mt-2 text-muted-foreground">
    Your cart is empty.
    <NuxtLink to="/" class="text-foreground underline underline-offset-4"
      >Browse the index</NuxtLink
    >
  </p>
  <div v-else class="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_16rem] md:gap-12">
    <ul class="border-t">
      <li
        v-for="item in data.cart.items"
        :key="item.sku"
        class="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] gap-4 border-b py-4"
      >
        <ProductArt :slug="slugOf(item.href)" />
        <div class="min-w-0">
          <NuxtLink :to="item.href" class="font-medium underline-offset-4 hover:underline">
            {{ item.name }}
          </NuxtLink>
          <p class="text-sm text-muted-foreground">
            {{ item.variant ? `${item.variant}, ` : ''
            }}<span class="font-mono text-xs">{{ item.sku }}</span>
          </p>
          <div class="mt-3 flex items-center gap-2">
            <!-- the pressed button's name and value come with the form data -->
            <form
              v-bind="affordance('updateQuantity', { sku: item.sku })"
              class="flex h-7 items-center rounded-md border"
              @submit.prevent="submit($event, 'updateQuantity')"
            >
              <input type="hidden" name="sku" :value="item.sku" />
              <SubmitButton
                :pending="pending"
                name="quantity"
                :value="item.quantity - 1"
                variant="ghost"
                size="icon"
                :disabled="item.quantity <= 1"
                :aria-label="`One fewer ${item.name}`"
              >
                <MinusIcon />
              </SubmitButton>
              <output class="w-6 text-center font-mono text-xs tabular-nums">
                {{ item.quantity }}
              </output>
              <SubmitButton
                :pending="pending"
                name="quantity"
                :value="item.quantity + 1"
                variant="ghost"
                size="icon"
                :disabled="item.quantity >= Math.min(item.stock, 10)"
                :aria-label="`One more ${item.name}`"
              >
                <PlusIcon />
              </SubmitButton>
            </form>
            <form
              v-bind="affordance('removeItem', { sku: item.sku })"
              @submit.prevent="submit($event, 'removeItem')"
            >
              <input type="hidden" name="sku" :value="item.sku" />
              <SubmitButton :pending="pending" variant="ghost" class="text-muted-foreground">
                Remove
              </SubmitButton>
            </form>
          </div>
        </div>
        <p class="font-mono text-sm tabular-nums">{{ item.total }}</p>
      </li>
    </ul>
    <aside aria-labelledby="summary" class="self-start md:sticky md:top-24">
      <h2 id="summary" class="text-sm font-medium">Order summary</h2>
      <div class="mt-2">
        <Totals :count="data.cart.count" :total="data.cart.subtotal" />
      </div>
      <NuxtLink
        to="/checkout"
        :class="cn(buttonVariants({ size: 'lg' }), 'mt-6 h-9 w-full text-sm')"
      >
        Check out
      </NuxtLink>
      <ul class="mt-6 space-y-1.5 text-xs text-muted-foreground">
        <li>Free shipping on every order</li>
        <li>Free returns within 30 days</li>
        <li>Taxes included where they apply</li>
      </ul>
    </aside>
    <section
      v-if="data.upsell.length > 0"
      aria-labelledby="upsell"
      class="mt-10 border-t pt-10 md:col-span-2"
    >
      <h2 id="upsell" class="text-lg font-semibold tracking-tight">Pairs well with</h2>
      <ProductList :products="data.upsell" class="mt-6" />
    </section>
  </div>
</template>
