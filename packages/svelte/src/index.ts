// @affordances/svelte: the same names and props as @affordances/react, but getAffordances() for useAffordances(): svelte
// names context getters get…, and it only works during a component's initialisation
export { default as Affordance } from './Affordance.svelte'
export { default as AffordancesProvider } from './AffordancesProvider.svelte'
export { getAffordances, type Affordances } from './context.js'
export {
  affordance,
  getModelContext,
  type AffordanceAttributes,
  type CallOptions,
  type ModelContext,
  type ModelContextTool,
} from '@affordances/client'
