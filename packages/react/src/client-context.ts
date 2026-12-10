import { createContext, type Context } from 'react'
import type { AffordancesClient } from '@affordances/client'

// the provider's client, for the dev overlay; not exported from the package
export const ClientContext: Context<AffordancesClient | null> =
  createContext<AffordancesClient | null>(null)
