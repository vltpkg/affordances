<script setup lang="ts">
// the example's one prerendered page (nuxt.config's routeRules), so md reads both kinds here: built once, served as a
// file. the header comes with it as it was at build, with no cart count, since prerendering has no visitor's session
useHead({
  title: 'About · Acme Store',
  meta: [{ name: 'description', content: "Who makes Acme Store's goods, and how." }],
})
</script>

<template>
  <h1 class="text-2xl font-semibold tracking-tight">About</h1>
  <div class="mt-6 max-w-prose space-y-4 text-pretty text-muted-foreground">
    <p>
      Acme Store makes a few things for the desk, the wall, and the walk in between: heavy cotton,
      thick keycaps, paper that takes a fountain pen. Each one is made in a small run, and when a
      run sells out, it's gone until the next.
    </p>
    <p>
      We'd rather make fewer things well than many things fast, so every product here is one we use
      every day. Free shipping on every order, and free returns for 30 days.
    </p>
    <p>
      This is a demo store. Nothing ships, and no order is charged.
      <NuxtLink to="/" class="text-foreground underline underline-offset-4"
        >Browse the index</NuxtLink
      >
    </p>
  </div>
</template>
