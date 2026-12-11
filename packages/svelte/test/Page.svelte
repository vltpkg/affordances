<script lang="ts">
  import { AgentMain, AgentText } from '@affordances/md/svelte'
  import { Affordance, AffordancesProvider, affordance } from '../src/index.ts'
</script>

<AffordancesProvider path="/products/tee">
  <AgentMain>
    <h1>Tee</h1>
    <p>SKUs: <AgentText md="TEE-S, TEE-M"><span>TEE-S</span><span>TEE-M</span></AgentText></p>
    <Affordance name="addToCart" input={{ sku: 'TEE-M' }}>
      <button type="submit">Add to cart</button>
    </Affordance>
    <button {...affordance('placeOrder')}>Place order</button>
  </AgentMain>
</AffordancesProvider>
