<script lang="ts">
  import { SearchIcon, ShoppingBagIcon, UserRoundIcon } from '@lucide/svelte'
  import type { Category } from '#lib/server/content.ts'
  import { searchHref } from '#lib/search.ts'
  import AgentViewToggle from './AgentViewToggle.svelte'
  import CategoriesMenu from './CategoriesMenu.svelte'
  import SearchForm from './SearchForm.svelte'

  // both come from the root layout's load, so kit's rerun of the loads after a form action updates the count
  let { cartCount, categories }: { cartCount: number; categories: Category[] } = $props()

  const focus = 'outline-none focus-visible:ring-2 focus-visible:ring-ring/30'
  const icon = `inline-flex h-8 items-center gap-1 rounded-md px-2 text-muted-foreground transition-colors duration-150 ease-out hover:text-foreground ${focus}`
</script>

<section
  aria-label="Announcement"
  class="bg-foreground px-4 py-2 text-center text-xs text-background"
>
  Free shipping on every order, and free returns for 30 days.
</section>
<header class="sticky top-0 z-10 border-b bg-background">
  <div class="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 sm:px-6">
    <a href="/" class={`flex items-baseline gap-2 rounded-md ${focus}`}>
      <span class="text-[17px] font-semibold tracking-tight">Acme Store</span>
    </a>
    <CategoriesMenu {categories} />
    <div class="-mr-2 ml-auto flex items-center gap-1">
      <SearchForm id="site-search" class="mr-1 max-sm:hidden sm:w-48 lg:w-56" />
      <a href="/search" class={`${icon} sm:hidden`}>
        <SearchIcon aria-hidden="true" class="size-4" />
        <span class="sr-only">Search</span>
      </a>
      <AgentViewToggle />
      <a href="/account/orders" class={icon}>
        <UserRoundIcon aria-hidden="true" class="size-4" />
        <span class="sr-only">Account</span>
      </a>
      <a href="/cart" class={icon}>
        <ShoppingBagIcon aria-hidden="true" class="size-4" />
        <span class="sr-only">Cart</span>
        <!-- the space keeps the link's name "Cart 2", not "Cart2" -->
        <span class="min-w-[1ch] font-mono text-sm text-foreground tabular-nums"
          >{cartCount ? ` ${cartCount}` : ''}</span
        >
      </a>
    </div>
  </div>
  <nav aria-label="Categories" class="border-t md:hidden">
    <ul class="mx-auto flex h-10 max-w-5xl items-center gap-1 overflow-x-auto px-2">
      {#each categories as { name: category } (category)}
        <li>
          <a href={searchHref(category)} class={`${icon} text-sm`}>{category}</a>
        </li>
      {/each}
    </ul>
  </nav>
</header>
