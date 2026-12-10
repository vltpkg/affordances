import {
  cartCount,
  formatPrice,
  getProduct,
  quantityInCart,
} from '@affordances/example-store/store'

// seam (P2-graph): the product page's defineState returns this, and throws not_found for a missing slug
export const loadProduct = (slug: string, sid: string | null) => {
  const product = getProduct(slug)
  if (!product) return null
  return {
    product: {
      name: product.name,
      category: product.category,
      description: product.description,
      option: product.option,
      details: product.details,
      variants: product.variants.map((v) => {
        const inCart = quantityInCart(sid, v.sku)
        return {
          sku: v.sku,
          label: v.label,
          price: formatPrice(v.price),
          stock: v.stock,
          ...(inCart && { inCart }),
        }
      }),
    },
    cart: { count: cartCount(sid) },
  }
}

export type ProductState = NonNullable<ReturnType<typeof loadProduct>>
