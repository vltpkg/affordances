<script setup lang="ts">
import { cn } from 'cn'
import type { Card } from '~~/server/lib/listing'

const props = defineProps<{ products: Card[]; class?: string }>()

const slugOf = (product: Card) => product.href.split('/').at(-1)!
</script>

<template>
  <ul :class="cn('grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 sm:gap-x-6', props.class)">
    <!-- the name is the link, stretched over the card, so the card reads as one link named for the product -->
    <li v-for="product in products" :key="product.href" class="group relative">
      <ProductArt
        :slug="slugOf(product)"
        class="transition-colors duration-150 ease-out group-hover:bg-accent"
      />
      <h3 class="mt-3 text-sm font-medium text-balance">
        <NuxtLink
          :to="product.href"
          class="outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring/30"
        >
          {{ product.name }}
        </NuxtLink>
      </h3>
      <p
        :class="
          cn(
            'mt-0.5 font-mono text-sm tabular-nums',
            !product.inStock && 'text-muted-foreground line-through',
          )
        "
      >
        {{ product.price }}
      </p>
      <p class="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Stars :rating="product.rating.average" />
        <span aria-hidden="true">({{ product.rating.count }})</span>
        <span class="sr-only">{{ product.rating.count }} reviews</span>
      </p>
      <p class="mt-1 text-xs text-muted-foreground">
        {{ product.inStock ? product.options : 'Sold out' }}
      </p>
    </li>
  </ul>
</template>
