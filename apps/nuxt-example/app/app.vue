<script setup lang="ts">
// seam (P4-md): apps/example also serves /llms.txt and /llms-full.txt, and md for each page; none of it is built here
// seam (P4-graph): apps/example's /api/affordances/graph and md routes, and the graph read on each page's url, go here
</script>

<template>
  <NuxtRouteAnnouncer />
  <SiteFrame>
    <NuxtPage />
  </SiteFrame>
</template>
