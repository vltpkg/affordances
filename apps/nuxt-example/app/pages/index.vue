<script setup lang="ts">
import { cn } from 'cn'
import { searchHref } from '~/utils/search'
import { buttonVariants } from '~/utils/ui'

const { data } = await useFetch('/api/storefront/home', { key: 'storefront:home' })
useHead({ title: 'Acme Store' })

const heading = 'text-lg font-semibold tracking-tight'
</script>

<template>
  <template v-if="data">
    <section class="grid items-center gap-8 md:grid-cols-2 md:gap-12">
      <div>
        <p class="text-sm text-muted-foreground">New: the Grid Poster, now in A2</p>
        <h1 class="mt-2 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Studio goods, made in small runs
        </h1>
        <p class="mt-4 max-w-md text-pretty text-muted-foreground">
          Heavy cotton, thick keycaps, and paper that takes a fountain pen. Things for the desk, the
          wall, and the walk in between.
        </p>
        <div class="mt-6 flex flex-wrap gap-2">
          <a href="#products" :class="cn(buttonVariants({ size: 'lg' }), 'h-9 px-4 text-sm')">
            Shop all products
          </a>
          <NuxtLink
            to="/products/grid-poster"
            :class="cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-9 px-4 text-sm')"
          >
            See the poster
          </NuxtLink>
        </div>
      </div>
      <ProductArt slug="grid-poster" class="aspect-[4/3]" />
    </section>

    <section aria-labelledby="categories" class="mt-20">
      <h2 id="categories" :class="heading">Shop by category</h2>
      <ul class="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 sm:gap-x-6">
        <li
          v-for="{ name: category, blurb, slug } in data.categories"
          :key="category"
          class="group relative"
        >
          <ProductArt
            :slug="slug"
            class="aspect-[4/3] transition-colors duration-150 ease-out group-hover:bg-accent"
          />
          <h3 class="mt-3 text-sm font-medium">
            <NuxtLink
              :to="searchHref(category)"
              class="outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring/30"
            >
              {{ category }}
            </NuxtLink>
          </h3>
          <p class="mt-0.5 text-xs text-muted-foreground">{{ blurb }}</p>
        </li>
      </ul>
    </section>

    <section id="products" aria-labelledby="products-heading" class="mt-20 scroll-mt-20">
      <h2 id="products-heading" :class="heading">All products</h2>
      <ProductList :products="data.products" class="mt-6" />
    </section>

    <section aria-labelledby="customers" class="mt-20 border-t pt-12">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 id="customers" :class="heading">What customers say</h2>
        <p class="flex items-center gap-2 text-sm text-muted-foreground">
          <Stars :rating="data.reviews.average" />
          {{ data.reviews.average }} from {{ data.reviews.count.toLocaleString('en-US') }} reviews
        </p>
      </div>
      <ul class="mt-8 grid gap-8 sm:grid-cols-3">
        <li v-for="t in data.testimonials" :key="t.author">
          <figure>
            <blockquote class="text-pretty">“{{ t.quote }}”</blockquote>
            <figcaption class="mt-3 text-sm text-muted-foreground">
              {{ t.author }}, on the {{ t.detail }}
            </figcaption>
          </figure>
        </li>
      </ul>
    </section>
  </template>
</template>
