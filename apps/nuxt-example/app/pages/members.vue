<script setup lang="ts">
// a members-only page, linked from nowhere: server/middleware/members.ts redirects it without the cookie member=1
useHead({ title: 'Members · Acme Store' })
</script>

<template>
  <h1 class="text-2xl font-semibold tracking-tight">Members</h1>
  <p class="mt-2 text-muted-foreground">Early access to the next small run.</p>
</template>
