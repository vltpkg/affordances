import { getReviews } from '@affordances/example-store/content'
import { formatPrice, listProducts, type Product } from '@affordances/example-store/store'

// one row of the index, also used by search
// the price shown is what you can buy now: the in-stock variants' prices, or all of them when it's sold out
export const listing = (product: Product) => {
  const available = product.variants.filter((v) => v.stock > 0)
  const prices = (available.length ? available : product.variants).map((v) => v.price)
  const low = Math.min(...prices)
  const count = product.variants.length
  return {
    name: product.name,
    href: `/products/${product.slug}`,
    category: product.category,
    options: product.option ? `${count} ${product.option.toLowerCase()}s` : 'One size',
    price: low === Math.max(...prices) ? formatPrice(low) : `From ${formatPrice(low)}`,
    inStock: available.length > 0,
  }
}

export type Listing = ReturnType<typeof listing>

// seam (P1-graph): the index's defineState returns this
export const loadIndex = () => ({ products: listProducts().map(listing) })

// a product card: the listing plus its stars, which come from the static reviews
export const card = (row: Listing) => {
  const { average, count } = getReviews(row.href.split('/').at(-1)!)
  return { ...row, rating: { average, count } }
}

export type Card = ReturnType<typeof card>
