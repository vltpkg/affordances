import {
  care,
  categories,
  categoryBlurbs,
  focus,
  getReviews,
  shipping,
  testimonials,
} from '@affordances/example-store/content'
import { listProducts } from '@affordances/example-store/store'

// the storefront copy around the catalog; it's static, but read on the server so the store stays out of the browser

// each category with its blurb and products, for the header's menu, the footer and the index
export const loadCategories = () =>
  categories().map(([category, products]) => ({
    name: category,
    blurb: categoryBlurbs[category] ?? '',
    products: products.map(({ slug, name }) => ({ slug, name })),
  }))

export type Category = ReturnType<typeof loadCategories>[number]

// every product's reviews, summed for the index
export const loadHomeContent = () => {
  const all = listProducts().map((p) => getReviews(p.slug))
  const count = all.reduce((sum, r) => sum + r.count, 0)
  const average =
    Math.round((all.reduce((sum, r) => sum + r.average * r.count, 0) / count) * 10) / 10
  return { reviews: { average, count }, testimonials }
}

export const loadProductContent = (slug: string) => ({
  reviews: getReviews(slug),
  care: care[slug]!,
  shipping,
  focus: focus[slug]!,
})
