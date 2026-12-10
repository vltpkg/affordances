// shell scaffolding: P2-graph replaces this with the UI path through the Affordances endpoint (DECISIONS 4)
import type { APIRoute } from 'astro'
import { loadProduct } from '@/lib/product'
import { getSessionId } from '@/lib/session'
import { json } from '../_respond'

export const prerender = false

// GET: the product page's live state (each variant's stock and how many are in the cart), for its purchase box
export const GET: APIRoute = ({ params, cookies }) => {
  const state = loadProduct(params.slug ?? '', getSessionId(cookies))
  return state ? json(state) : json({ error: 'not_found' }, 404)
}
