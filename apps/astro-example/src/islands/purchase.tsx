// oxlint-disable nextjs/no-html-link-for-pages -- no next here: astro pages are documents, so links are plain anchors
import { useEffect, useState } from 'react'
import { cn } from 'cn'
import { Input } from '@affordances/ui/components/input'
import { SubmitButton } from '@/components/submit-button'
import { addToCart, getProduct } from '@/lib/shell-api'
import { remaining, type ProductVariant } from '@/lib/variant'

type Product = {
  slug: string
  name: string
  option: 'Size' | 'Color' | null
  variants: ProductVariant[]
}

// one honest sentence about what's scarce
const availability = ({ name, option, variants }: Product) => {
  const notes = variants.flatMap((v) => {
    const left = remaining(v)
    const what = option ? `${option} ${v.label}` : name
    if (v.stock === 0) return `${what} is sold out.`
    if (left === 0) return `Every ${what} in stock is in your cart.`
    if (left <= 3) return option ? `${left} left in ${v.label}.` : `${left} left.`
    return []
  })
  return notes.length ? notes.join(' ') : 'In stock.'
}

// the purchase box: stock and the person's cart are live, so it renders the build's stock first,
// then loads both from the server. props are the variants only; the store stays on the server
export const Purchase = (props: Product) => {
  const [variants, setVariants] = useState(props.variants)
  const [error, setError] = useState<string | null>(null)
  // the form resets after adding, so a new key keeps the variant that was just added selected
  const [version, setVersion] = useState(0)
  const product = { ...props, variants }

  const reload = (slug: string) =>
    getProduct(slug).then((state) => {
      setVariants(state.product.variants)
      setVersion((v) => v + 1)
    })
  useEffect(() => {
    // the build's stock stays on screen if this fails
    getProduct(props.slug).then(
      (state) => {
        setVariants(state.product.variants)
        setVersion((v) => v + 1)
      },
      () => {},
    )
  }, [props.slug])

  const available = variants.filter((v) => remaining(v) > 0)
  const open = available.find((v) => v.inCart) ?? available[0]
  const inCart = variants.reduce((sum, v) => sum + (v.inCart ?? 0), 0)
  const pricesDiffer = new Set(variants.map((v) => v.price)).size > 1

  return (
    // seam (P2-graph): <Affordance name="addToCart" input={{ sku }} for a single variant> wraps this form
    <form
      key={version}
      action={async (formData) => {
        setError(null)
        try {
          await addToCart(formData)
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e))
        }
        await reload(props.slug)
      }}
      className="mt-8"
    >
      {product.option ? (
        <fieldset>
          <legend className="text-sm font-medium">{product.option}</legend>
          <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
            {variants.map((v) => (
              <label
                key={v.sku}
                className={cn(
                  'flex h-11 cursor-pointer flex-col items-center justify-center rounded-md border text-sm transition-colors duration-150 ease-out',
                  'hover:border-ring has-checked:border-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring/30',
                  'has-disabled:cursor-not-allowed has-disabled:border-border has-disabled:text-muted-foreground has-disabled:line-through',
                )}
              >
                <input
                  type="radio"
                  name="sku"
                  value={v.sku}
                  defaultChecked={v === open}
                  disabled={remaining(v) <= 0}
                  className="sr-only"
                />
                {v.label}
                {pricesDiffer && (
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {v.price}
                  </span>
                )}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        open && <input type="hidden" name="sku" value={open.sku} />
      )}
      <p className="mt-3 text-sm text-muted-foreground">{availability(product)}</p>
      <div className="mt-6 flex items-center gap-3">
        <label htmlFor="quantity" className="text-sm font-medium">
          Quantity
        </label>
        <Input
          id="quantity"
          name="quantity"
          type="number"
          inputMode="numeric"
          min={1}
          max={10}
          defaultValue={1}
          disabled={!open}
          className="h-9 w-16 text-center font-mono text-sm tabular-nums md:text-sm"
        />
        <SubmitButton size="lg" className="h-9 flex-1 text-sm" disabled={!open}>
          {open ? 'Add to cart' : 'Sold out'}
        </SubmitButton>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {inCart > 0 && (
        <p className="mt-3 text-sm text-muted-foreground motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200">
          {inCart} in your cart.{' '}
          <a href="/cart" className="text-foreground underline underline-offset-4">
            View cart
          </a>
        </p>
      )}
    </form>
  )
}
