<script setup lang="ts">
import { AffordancesProvider } from '@affordances/vue'
import { AffordancesDevtools } from '@affordances/vue/dev'

const route = useRoute()
const dialog = ref<{ ask: (message: string) => Promise<boolean> }>()
const dev = import.meta.dev

// after an agent's call (a WebMCP tool) or a person's UI-mode call: every page's data refetches (the page's state,
// its storefront data and the header's shell, with its count), then a redirect. navigateTo follows an external url too
const onDelta = async (delta: { redirect?: string }) => {
  await refreshNuxtData()
  if (delta.redirect) await navigateTo(delta.redirect)
}
</script>

<template>
  <NuxtRouteAnnouncer />
  <!-- the page's graph and its actions as WebMCP tools, following the url; an agent's confirm action asks in the dialog -->
  <AffordancesProvider
    :path="route.fullPath.split('#')[0]"
    :confirm="(message: string) => dialog?.ask(message) ?? Promise.resolve(false)"
    @delta="onDelta"
  >
    <SiteFrame>
      <NuxtPage />
    </SiteFrame>
    <AffordancesDevtools v-if="dev" />
  </AffordancesProvider>
  <ConfirmDialog ref="dialog" />
</template>
