<script setup lang="ts">
import type { Category } from '~~/server/lib/content'
import { searchHref } from '~/utils/search'

const props = defineProps<{ categories: Category[] }>()

const link =
  'rounded-sm text-muted-foreground transition-colors duration-150 ease-out outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30'

// the store's own pages beyond the shop aren't built in the demo; these hrefs are where a shop keeps them.
// the shop column lists the categories from /api/storefront/shell
const columns = computed<[string, [string, string][]][]>(() => [
  [
    'Shop',
    [
      ...props.categories.map(({ name }): [string, string] => [name, searchHref(name)]),
      ['All products', '/#products'],
    ],
  ],
  [
    'Help',
    [
      ['Shipping', '/pages/shipping'],
      ['Returns & exchanges', '/pages/returns'],
      ['FAQ', '/pages/faq'],
      ['Track an order', '/account/orders'],
      ['Contact us', 'mailto:hello@affordsupply.example'],
    ],
  ],
  [
    'Company',
    [
      ['About', '/pages/about'],
      ['Journal', '/blogs/journal'],
      ['Stockists', '/pages/stockists'],
      ['Careers', '/pages/careers'],
    ],
  ],
])

const legal = [
  ['Privacy policy', '/policies/privacy-policy'],
  ['Terms of service', '/policies/terms-of-service'],
  ['Refund policy', '/policies/refund-policy'],
  ['Accessibility', '/pages/accessibility'],
]

const payments = ['Visa', 'Mastercard', 'American Express', 'Apple Pay', 'Google Pay']
</script>

<template>
  <footer class="border-t text-sm">
    <div
      class="mx-auto grid max-w-5xl grid-cols-2 gap-10 px-4 py-12 sm:grid-cols-3 sm:px-6 md:grid-cols-[1fr_1fr_1fr_minmax(0,1.6fr)]"
    >
      <nav
        v-for="[heading, links] in columns"
        :key="heading"
        :aria-labelledby="`footer-${heading}`"
      >
        <h2 :id="`footer-${heading}`" class="font-medium">{{ heading }}</h2>
        <ul class="mt-3 space-y-2">
          <li v-for="[label, href] in links" :key="label">
            <NuxtLink :to="href" :class="link">{{ label }}</NuxtLink>
          </li>
        </ul>
      </nav>
      <section aria-labelledby="footer-newsletter" class="col-span-2 sm:col-span-3 md:col-span-1">
        <h2 id="footer-newsletter" class="font-medium">Get new runs first</h2>
        <p class="mt-3 max-w-sm text-pretty text-muted-foreground">
          One email when something new is made, never more than once a month.
        </p>
        <Newsletter />
      </section>
    </div>
    <div class="border-t">
      <div
        class="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 text-xs text-muted-foreground sm:px-6 md:flex-row md:items-center md:justify-between"
      >
        <div class="flex flex-col gap-2 sm:flex-row sm:gap-6">
          <p>© 2026 Acme Store. A demo store: nothing ships.</p>
          <ul aria-label="Legal" class="flex flex-wrap gap-x-4 gap-y-2">
            <li v-for="[label, href] in legal" :key="label">
              <NuxtLink :to="href" :class="link">{{ label }}</NuxtLink>
            </li>
          </ul>
        </div>
        <ul aria-label="Payment methods" class="flex flex-wrap gap-1.5">
          <li
            v-for="method in payments"
            :key="method"
            class="rounded-sm border px-1.5 py-0.5 text-[11px] leading-4"
          >
            {{ method }}
          </li>
        </ul>
      </div>
    </div>
  </footer>
</template>
