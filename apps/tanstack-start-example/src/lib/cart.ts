import { findVariant, formatPrice, getCart } from '@affordances/example-store/store'

// seam (P1-graph): the cart's and checkout's defineState return this
export const loadCart = (sid: string | null) => {
  const items = getCart(sid).map((item) => ({ item, ...findVariant(item.sku)! }))
  const subtotal = items.reduce((sum, { item, variant }) => sum + item.quantity * variant.price, 0)
  return {
    cart: {
      items: items.map(({ item, product, variant }) => ({
        sku: item.sku,
        name: product.name,
        href: `/products/${product.slug}`,
        variant: product.option && `${product.option} ${variant.label}`,
        quantity: item.quantity,
        stock: variant.stock,
        price: formatPrice(variant.price),
        total: formatPrice(item.quantity * variant.price),
      })),
      count: items.reduce((sum, { item }) => sum + item.quantity, 0),
      subtotal: formatPrice(subtotal),
    },
  }
}

export type CartState = ReturnType<typeof loadCart>

export const loadCheckout = loadCart
