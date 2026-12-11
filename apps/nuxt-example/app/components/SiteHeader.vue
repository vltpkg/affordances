<script setup lang="ts">
import { SearchIcon, ShoppingBagIcon, UserRoundIcon } from '@lucide/vue'
import type { Category } from '~~/server/lib/content'
import { searchHref } from '~/utils/search'

// both come from /api/storefront/shell, which the provider's onDelta refetches after every call, so the count follows
defineProps<{ cartCount: number; categories: Category[] }>()

const focus = 'outline-none focus-visible:ring-2 focus-visible:ring-ring/30'
const icon = `inline-flex h-8 items-center gap-1 rounded-md px-2 text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground ${focus}`
</script>

<template>
  <section
    aria-label="Announcement"
    class="bg-foreground px-4 py-2 text-center text-xs text-background"
  >
    Free shipping on every order, and free returns for 30 days.
  </section>
  <header class="sticky top-0 z-10 border-b bg-background">
    <div class="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 sm:px-6">
      <NuxtLink to="/" :class="`flex items-baseline gap-2 rounded-md ${focus}`">
        <span class="text-[17px] font-semibold tracking-tight">Acme Store</span>
      </NuxtLink>
      <CategoriesMenu :categories="categories" />
      <div class="-mr-2 ml-auto flex items-center gap-1">
        <SearchForm id="site-search" class="mr-1 max-sm:hidden sm:w-48 lg:w-56" />
        <NuxtLink to="/search" :class="`${icon} sm:hidden`">
          <SearchIcon aria-hidden="true" class="size-4" />
          <span class="sr-only">Search</span>
        </NuxtLink>
        <!-- seam (P4-graph): the Agent view switch sits here -->
        <NuxtLink to="/account/orders" :class="icon">
          <UserRoundIcon aria-hidden="true" class="size-4" />
          <span class="sr-only">Account</span>
        </NuxtLink>
        <NuxtLink to="/cart" :class="icon">
          <ShoppingBagIcon aria-hidden="true" class="size-4" />
          <span class="sr-only">Cart</span>
          <!-- the space keeps the link's name "Cart 2", not "Cart2" -->
          <span class="min-w-[1ch] font-mono text-sm text-foreground tabular-nums">{{
            cartCount ? ` ${cartCount}` : ''
          }}</span>
        </NuxtLink>
      </div>
    </div>
    <nav aria-label="Categories" class="border-t md:hidden">
      <ul class="mx-auto flex h-10 max-w-5xl items-center gap-1 overflow-x-auto px-2">
        <li v-for="{ name: category } in categories" :key="category">
          <NuxtLink :to="searchHref(category)" :class="`${icon} text-sm`">{{ category }}</NuxtLink>
        </li>
      </ul>
    </nav>
  </header>
</template>
