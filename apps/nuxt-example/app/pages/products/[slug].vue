<script setup lang="ts">
import { AgentText } from '@affordances/md/vue'
import { affordance } from '@affordances/vue'
import { ChevronRightIcon } from '@lucide/vue'
import { cn } from 'cn'
import { searchHref } from '~/utils/search'
import type { ProductState } from '../../../server/lib/product'
import { input } from '~/utils/ui'
import { remaining } from '~/utils/variant'

const route = useRoute()
const slug = route.params.slug as string
// the product and the person's cart from the page's own state (its graph); its copy, reviews and related products from
// the storefront route, whose 404 is the page's
const { data: storefront, error } = await useFetch(
  `/api/storefront/products/${encodeURIComponent(slug)}`,
  { key: `storefront:product:${slug}` },
)
const { data: state } = await usePageState<ProductState>()
if (error.value || !storefront.value || !state.value)
  throw createError({
    statusCode: error.value?.statusCode ?? 404,
    statusMessage: 'Not found',
    fatal: true,
  })
const page = computed(() => ({ ...storefront.value!, ...state.value!.entities }))

const product = computed(() => page.value.product)
const available = computed(() => product.value.variants.filter((v) => remaining(v) > 0))
// after adding, keep the variant that was just added selected, as the other shells do
const open = computed(() => available.value.find((v) => v.inCart) ?? available.value[0])
const inCart = computed(() => product.value.variants.reduce((sum, v) => sum + (v.inCart ?? 0), 0))
const pricesDiffer = computed(() => new Set(product.value.variants.map((v) => v.price)).size > 1)

// one honest sentence about what's scarce
const availability = computed(() => {
  const { name, option, variants } = product.value
  const notes = variants.flatMap((v) => {
    const left = remaining(v)
    const what = option ? `${option} ${v.label}` : name
    if (v.stock === 0) return `${what} is sold out.`
    if (left === 0) return `Every ${what} in stock is in your cart.`
    if (left <= 3) return option ? `${left} left in ${v.label}.` : `${left} left.`
    return []
  })
  return notes.length ? notes.join(' ') : 'In stock.'
})

const sku = ref(open.value?.sku)
const quantity = ref(1)
const { pending, error: failure, submit } = useUiCall()
const add = async (event: SubmitEvent) => {
  if (!(await submit(event, 'addToCart'))) return
  quantity.value = 1
  sku.value = open.value?.sku
}

useHead({
  title: () => `${product.value.name} · Acme Store`,
  meta: [{ name: 'description', content: () => product.value.description }],
})

const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
const heading = 'text-lg font-semibold tracking-tight'
</script>

<template>
  <nav aria-label="breadcrumb">
    <ol class="flex flex-wrap items-center gap-1.5 text-sm wrap-break-word text-muted-foreground">
      <li class="inline-flex items-center gap-1">
        <NuxtLink to="/" class="transition-colors hover:text-foreground">Home</NuxtLink>
      </li>
      <li role="presentation" aria-hidden="true" class="[&>svg]:size-3.5"><ChevronRightIcon /></li>
      <li class="inline-flex items-center gap-1">
        <NuxtLink
          :to="searchHref(product.category)"
          class="transition-colors hover:text-foreground"
        >
          {{ product.category }}
        </NuxtLink>
      </li>
      <li role="presentation" aria-hidden="true" class="[&>svg]:size-3.5"><ChevronRightIcon /></li>
      <li class="inline-flex items-center gap-1">
        <span aria-current="page" class="font-normal text-foreground">{{ product.name }}</span>
      </li>
    </ol>
  </nav>
  <div class="mt-6 grid gap-8 md:grid-cols-2 md:gap-12">
    <Gallery
      :slug="slug"
      :name="product.name"
      :focus="page.focus"
      class="self-start md:sticky md:top-24"
    />
    <div>
      <h1 class="text-2xl font-semibold tracking-tight text-balance">{{ product.name }}</h1>
      <p class="mt-2 flex items-center gap-3">
        <span class="font-mono tabular-nums">{{ page.price }}</span>
        <a
          href="#reviews"
          class="flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          <Stars :rating="page.reviews.average" />
          {{ page.reviews.count }} reviews
        </a>
      </p>
      <p class="mt-6 max-w-prose text-pretty text-muted-foreground">{{ product.description }}</p>

      <form
        v-bind="
          affordance(
            'addToCart',
            product.variants.length === 1 ? { sku: product.variants[0]!.sku } : undefined,
          )
        "
        class="mt-8"
        @submit.prevent="add"
      >
        <fieldset v-if="product.option">
          <legend class="text-sm font-medium">{{ product.option }}</legend>
          <div class="mt-2 grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
            <label
              v-for="v in product.variants"
              :key="v.sku"
              :class="
                cn(
                  'flex h-11 cursor-pointer flex-col items-center justify-center rounded-md border text-sm transition-colors duration-150 ease-out',
                  'hover:border-ring has-checked:border-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring/30',
                  'has-disabled:cursor-not-allowed has-disabled:border-border has-disabled:text-muted-foreground has-disabled:line-through',
                )
              "
            >
              <input
                v-model="sku"
                type="radio"
                name="sku"
                :value="v.sku"
                :disabled="remaining(v) <= 0"
                class="sr-only"
              />
              {{ v.label }}
              <span
                v-if="pricesDiffer"
                class="font-mono text-xs text-muted-foreground tabular-nums"
              >
                {{ v.price }}
              </span>
            </label>
          </div>
        </fieldset>
        <input v-else-if="open" type="hidden" name="sku" :value="open.sku" />
        <p class="mt-3 text-sm text-muted-foreground">{{ availability }}</p>
        <div class="mt-6 flex items-center gap-3">
          <label for="quantity" class="text-sm font-medium">Quantity</label>
          <input
            id="quantity"
            v-model="quantity"
            name="quantity"
            type="number"
            inputmode="numeric"
            min="1"
            max="10"
            :disabled="!open"
            :class="cn(input, 'h-9 w-16 text-center font-mono text-sm tabular-nums md:text-sm')"
          />
          <SubmitButton :pending="pending" size="lg" class="h-9 flex-1 text-sm" :disabled="!open">
            {{ open ? 'Add to cart' : 'Sold out' }}
          </SubmitButton>
        </div>
        <p v-if="failure" role="alert" class="mt-3 text-sm text-destructive">{{ failure }}</p>
        <p
          v-else-if="inCart > 0"
          class="mt-3 text-sm text-muted-foreground motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
        >
          {{ inCart }} in your cart.
          <NuxtLink to="/cart" class="text-foreground underline underline-offset-4"
            >View cart</NuxtLink
          >
        </p>
      </form>

      <ul class="mt-6 space-y-1 text-sm text-muted-foreground">
        <li>Free shipping, dispatched within 2 business days</li>
        <li>Free returns within 30 days</li>
      </ul>
      <dl class="mt-10 border-t text-sm">
        <div
          v-for="[term, detail] in Object.entries(product.details)"
          :key="term"
          class="grid grid-cols-[7rem_1fr] gap-4 border-b py-2.5"
        >
          <dt class="text-muted-foreground">{{ term }}</dt>
          <dd>{{ detail }}</dd>
        </div>
        <div class="grid grid-cols-[7rem_1fr] gap-4 border-b py-2.5">
          <dt class="text-muted-foreground">SKU</dt>
          <!-- the gap separates them on screen; agents get a list -->
          <dd class="flex flex-wrap gap-x-3 font-mono text-xs leading-5">
            <AgentText :md="product.variants.map((v) => v.sku).join(', ')">
              <span v-for="v in product.variants" :key="v.sku">{{ v.sku }}</span>
            </AgentText>
          </dd>
        </div>
      </dl>
      <More title="Shipping & returns" :items="page.shipping" />
      <More title="Care" :items="page.care" />
    </div>
  </div>

  <section id="reviews" aria-labelledby="reviews-heading" class="mt-20 scroll-mt-20 border-t pt-12">
    <h2 id="reviews-heading" :class="heading">Reviews</h2>
    <div class="mt-6 grid gap-10 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-12">
      <div>
        <p class="flex items-center gap-3">
          <span class="text-3xl font-semibold tracking-tight tabular-nums">
            {{ page.reviews.average }}
          </span>
          <Stars :rating="page.reviews.average" />
        </p>
        <p class="mt-1 text-sm text-muted-foreground">Based on {{ page.reviews.count }} reviews</p>
        <ul class="mt-5 space-y-1.5 text-xs text-muted-foreground">
          <li
            v-for="(n, i) in page.reviews.counts"
            :key="i"
            class="grid grid-cols-[3.5rem_1fr_2.5rem] items-center gap-2"
          >
            <span>{{ 5 - i }} {{ i === 4 ? 'star' : 'stars' }}</span>
            <span aria-hidden="true" class="h-1.5 overflow-hidden rounded-full bg-muted">
              <span
                class="block h-full rounded-full bg-foreground"
                :style="{ width: `${(n / page.reviews.count) * 100}%` }"
              ></span>
            </span>
            <span class="text-right font-mono tabular-nums">{{ n }}</span>
          </li>
        </ul>
      </div>
      <ul class="divide-y border-y">
        <li v-for="review in page.reviews.recent" :key="review.author">
          <article class="py-5">
            <Stars :rating="review.rating" />
            <h3 class="mt-2 font-medium">{{ review.title }}</h3>
            <p class="mt-1 max-w-prose text-pretty text-muted-foreground">{{ review.body }}</p>
            <p class="mt-3 text-xs text-muted-foreground">
              {{ review.author }}, {{ review.location }} · Verified buyer ·
              <time :datetime="review.date">{{ date.format(new Date(review.date)) }}</time
              >{{ review.bought ? ` · ${review.bought}` : '' }}
            </p>
          </article>
        </li>
      </ul>
    </div>
  </section>

  <section aria-labelledby="related" class="mt-20 border-t pt-12">
    <h2 id="related" :class="heading">You may also like</h2>
    <ProductList :products="page.related" class="mt-6" />
  </section>
</template>
