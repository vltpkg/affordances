// oxlint-disable nextjs/no-html-link-for-pages -- no next here: astro pages are documents, so links are plain anchors
import { useState } from 'react'
import { MinusIcon, PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { buttonVariants } from '@affordances/ui/components/button'
import { ProductArt } from '@/components/product-art'
import { ProductList } from '@/components/product-list'
import { SubmitButton } from '@/components/submit-button'
import { Totals } from '@/components/totals'
import { affordance } from '@affordances/client'
import type { CartState } from '@/lib/cart'
import { call } from '@/lib/client'
import type { Card } from '@/lib/listing'
import { usePageState } from '@/lib/use-affordances'

// the person's cart, rendered on the server, then from the page's graph after each change. children are the page's
// static notes; `upsell` is every product in stock, and the four not in the cart are shown
export const Cart = ({
  initial,
  upsell: candidates,
  children,
}: {
  initial: CartState
  upsell: Card[]
  children?: React.ReactNode
}) => {
  const { cart } = usePageState(initial)
  const [error, setError] = useState<string | null>(null)

  // a person's change, in UI mode; the client refetches the graph after it, so the lines and totals follow
  const change = (action: 'updateQuantity' | 'removeItem') => async (data: FormData) => {
    // the action's schema coerces the form's strings
    const delta = await call(action, Object.fromEntries(data))
    setError(delta.ok ? null : (delta.error?.message ?? 'That didn’t work.'))
  }

  const inCart = cart.items.map((item) => item.href)
  const upsell = candidates.filter((p) => !inCart.includes(p.href)).slice(0, 4)
  if (!cart.count)
    return (
      <p className="mt-2 text-muted-foreground">
        Your cart is empty.{' '}
        <a href="/" className="text-foreground underline underline-offset-4">
          Browse the index
        </a>
      </p>
    )

  return (
    <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_16rem] md:gap-12">
      <ul className="border-t">
        {cart.items.map((item) => (
          <li
            key={item.sku}
            className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] gap-4 border-b py-4"
          >
            <ProductArt slug={item.href.split('/').at(-1)!} />
            <div className="min-w-0">
              <a href={item.href} className="font-medium underline-offset-4 hover:underline">
                {item.name}
              </a>
              <p className="text-sm text-muted-foreground">
                {item.variant && `${item.variant}, `}
                <span className="font-mono text-xs">{item.sku}</span>
              </p>
              <div className="mt-3 flex items-center gap-2">
                <form
                  {...affordance('updateQuantity', { sku: item.sku })}
                  // the pressed button's name and value come with the form data
                  action={change('updateQuantity')}
                  className="flex h-7 items-center rounded-md border"
                >
                  <input type="hidden" name="sku" value={item.sku} />
                  <SubmitButton
                    name="quantity"
                    value={item.quantity - 1}
                    variant="ghost"
                    size="icon"
                    disabled={item.quantity <= 1}
                    aria-label={`One fewer ${item.name}`}
                  >
                    <MinusIcon />
                  </SubmitButton>
                  <output className="w-6 text-center font-mono text-xs tabular-nums">
                    {item.quantity}
                  </output>
                  <SubmitButton
                    name="quantity"
                    value={item.quantity + 1}
                    variant="ghost"
                    size="icon"
                    disabled={item.quantity >= Math.min(item.stock, 10)}
                    aria-label={`One more ${item.name}`}
                  >
                    <PlusIcon />
                  </SubmitButton>
                </form>
                <form
                  {...affordance('removeItem', { sku: item.sku })}
                  action={change('removeItem')}
                >
                  <input type="hidden" name="sku" value={item.sku} />
                  <SubmitButton variant="ghost" className="text-muted-foreground">
                    Remove
                  </SubmitButton>
                </form>
              </div>
            </div>
            <p className="font-mono text-sm tabular-nums">{item.total}</p>
          </li>
        ))}
      </ul>
      <aside aria-labelledby="summary" className="self-start md:sticky md:top-24">
        <h2 id="summary" className="text-sm font-medium">
          Order summary
        </h2>
        <div className="mt-2">
          <Totals count={cart.count} total={cart.subtotal} />
        </div>
        <a
          href="/checkout"
          className={cn(buttonVariants({ size: 'lg' }), 'mt-6 h-9 w-full text-sm')}
        >
          Check out
        </a>
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
        {children}
      </aside>
      {upsell.length > 0 && (
        <section aria-labelledby="upsell" className="mt-10 border-t pt-10 md:col-span-2">
          <h2 id="upsell" className="text-lg font-semibold tracking-tight">
            Pairs well with
          </h2>
          <ProductList products={upsell} className="mt-6" />
        </section>
      )}
    </div>
  )
}
