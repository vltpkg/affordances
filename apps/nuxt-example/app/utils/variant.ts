import type { ProductState } from '~~/server/lib/product'

// no store import here: the product page's form uses this in the browser
export type ProductVariant = ProductState['product']['variants'][number]

// what's left to add once the cart is counted
export const remaining = (variant: ProductVariant) => variant.stock - (variant.inCart ?? 0)
