<script setup lang="ts">
import { AffordancesProvider } from '@affordances/vue'
import { AffordancesDevtools } from '@affordances/vue/dev'

const route = useRoute()
const dialog = ref<{ ask: (message: string) => Promise<boolean> }>()
const dev = import.meta.dev
// the page's path and query, without the hash
const path = computed(() => route.fullPath.split('#')[0] ?? route.path)
// an agent's confirm action asks in the dialog; with no dialog yet (before mount), it's refused
const confirm = (message: string) => dialog.value?.ask(message) ?? Promise.resolve(false)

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
  <AffordancesProvider :path="path" :confirm="confirm" @delta="onDelta">
    <SiteFrame>
      <NuxtPage />
    </SiteFrame>
    <AffordancesDevtools v-if="dev" />
  </AffordancesProvider>
  <ConfirmDialog ref="dialog" />
</template>
