import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@affordances/ui/components/navigation-menu'
import type { Category } from '@/lib/content'
import { ProductArt } from '@/components/product-art'

const searchHref = (q: string) => `/search?q=${encodeURIComponent(q)}`

// a dropdown per category, like a small shop's mega menu: its products, then the whole category.
// base ui opens it, so the header hydrates it (client:idle); its props are names and slugs only
export const CategoriesMenu = ({ categories }: { categories: Category[] }) => (
  <NavigationMenu aria-label="Main" className="max-md:hidden">
    <NavigationMenuList className="gap-0">
      {categories.map(({ name: category, blurb, products }) => (
        <NavigationMenuItem key={category}>
          <NavigationMenuTrigger className="h-8 px-3 font-normal text-muted-foreground hover:bg-transparent hover:text-foreground focus:bg-transparent data-popup-open:bg-transparent data-popup-open:text-foreground">
            {category}
          </NavigationMenuTrigger>
          <NavigationMenuContent>
            <div className="w-72 p-1">
              <p className="px-2 pt-1 pb-2 text-xs text-muted-foreground">{blurb}</p>
              <ul>
                {products.map((product) => (
                  <li key={product.slug}>
                    <NavigationMenuLink
                      href={`/products/${product.slug}`}
                      className="flex-row items-center gap-3"
                    >
                      <ProductArt slug={product.slug} className="size-10 shrink-0" />
                      {product.name}
                    </NavigationMenuLink>
                  </li>
                ))}
                <li className="mt-1 border-t pt-1">
                  <NavigationMenuLink href={searchHref(category)}>
                    Shop all {category.toLowerCase()}
                  </NavigationMenuLink>
                </li>
              </ul>
            </div>
          </NavigationMenuContent>
        </NavigationMenuItem>
      ))}
    </NavigationMenuList>
  </NavigationMenu>
)
