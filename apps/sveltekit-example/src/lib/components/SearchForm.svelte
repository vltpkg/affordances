<script lang="ts">
  import { cn } from 'cn'
  import { input } from '#lib/ui.ts'

  // the header and the search page each carry one, so the id is theirs to pick.
  // a plain GET form to /search; kit navigates it on the client, as next/form does in apps/example
  let {
    id = 'q',
    value,
    class: className,
  }: { id?: string; value?: string; class?: string } = $props()
</script>

<search class={cn('w-full sm:w-64', className)}>
  <form action="/search">
    <label for={id} class="sr-only">Search</label>
    <input
      {id}
      name="q"
      type="search"
      placeholder="Search products"
      defaultValue={value ?? ''}
      class={cn(input, 'h-8')}
    />
  </form>
</search>
