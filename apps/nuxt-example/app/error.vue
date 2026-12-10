<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const notFound = computed(() => props.error.statusCode === 404)
useHead({ title: () => `${notFound.value ? 'Not found' : 'Error'} · Acme Store` })
</script>

<template>
  <SiteFrame>
    <template v-if="notFound">
      <h1 class="text-2xl font-semibold tracking-tight">Not found</h1>
      <p class="mt-2 text-muted-foreground">
        There is nothing at this address.
        <NuxtLink to="/" class="text-foreground underline underline-offset-4" @click="clearError()">
          Back to the index
        </NuxtLink>
      </p>
    </template>
    <template v-else>
      <h1 class="text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p class="mt-2 text-muted-foreground">{{ error.statusMessage ?? error.message }}</p>
    </template>
  </SiteFrame>
</template>
