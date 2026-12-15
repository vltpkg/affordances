<script lang="ts">
  let { count, total }: { count: number; total: string } = $props()
</script>

<!-- shipping is always free here, so the subtotal is the total -->
<dl class="text-sm">
  <div class="flex justify-between py-2">
    <dt class="text-muted-foreground">Subtotal ({count} {count === 1 ? 'item' : 'items'})</dt>
    <dd class="font-mono tabular-nums">{total}</dd>
  </div>
  <div class="flex justify-between py-2">
    <dt class="text-muted-foreground">Standard shipping</dt>
    <dd>Free</dd>
  </div>
  <div class="flex justify-between border-t pt-3 font-medium">
    <dt>Total</dt>
    <dd class="font-mono tabular-nums">{total}</dd>
  </div>
</dl>
