<script lang="ts">
  import { page } from '$app/state'
</script>

<svelte:head>
  <title>{page.status === 404 ? 'Not found' : 'Error'} · Acme Store</title>
</svelte:head>

{#if page.status === 404}
  <h1 class="text-2xl font-semibold tracking-tight">Not found</h1>
  <p class="mt-2 text-muted-foreground">
    There is nothing at this address.
    <a href="/" class="text-foreground underline underline-offset-4">Back to the index</a>
  </p>
{:else}
  <h1 class="text-2xl font-semibold tracking-tight">Something went wrong</h1>
  <p class="mt-2 text-muted-foreground">{page.error?.message}</p>
{/if}
