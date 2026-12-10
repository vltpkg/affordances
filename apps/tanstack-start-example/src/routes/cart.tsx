import { createFileRoute, Link } from '@tanstack/react-router'
import { MinusIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Affordance, useAffordances } from '@affordances/react'
import { cn } from 'cn'
import { buttonVariants } from '@affordances/ui/components/button'
import { ProductArt } from '@/components/product-art'
import { ProductList } from '@/components/product-list'
import { SubmitButton } from '@/components/submit-button'
import { Totals } from '@/components/totals'
import { getCartPage } from '@/lib/cart.functions'

const Cart = () => {
  const { call } = useAffordances()
  const [error, setError] = useState<string>()
  // a person's change, in UI mode; the provider's onDelta reruns the loaders
  const change = async (action: 'updateQuantity' | 'removeItem', formData: FormData) => {
    const delta = await call(action, Object.fromEntries(formData), { via: 'ui' })
    setError(delta.ok ? undefined : delta.error?.message)
  }
  const { cart, upsell } = Route.useLoaderData()
  if (!cart.count)
    return (
      <p className="mt-2 text-muted-foreground">
        Your cart is empty.{' '}
        <Link to="/" className="text-foreground underline underline-offset-4">
          Browse the index
        </Link>
      </p>
    )

  return (
    <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_16rem] md:gap-12">
      {error && (
        <p role="alert" className="text-sm text-destructive md:col-span-2">
          {error}
        </p>
      )}
      <ul className="border-t">
        {cart.items.map((item) => (
          <li
            key={item.sku}
            className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] gap-4 border-b py-4"
          >
            <ProductArt slug={item.href.split('/').at(-1)!} />
            <div className="min-w-0">
              <Link
                to="/products/$slug"
                params={{ slug: item.href.split('/').at(-1)! }}
                className="font-medium underline-offset-4 hover:underline"
              >
                {item.name}
              </Link>
              <p className="text-sm text-muted-foreground">
                {item.variant && `${item.variant}, `}
                <span className="font-mono text-xs">{item.sku}</span>
              </p>
              <div className="mt-3 flex items-center gap-2">
                <Affordance name="updateQuantity" input={{ sku: item.sku }}>
                  <form
                    // the pressed button's name and value come with the form data
                    action={(formData) => change('updateQuantity', formData)}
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
                </Affordance>
                <Affordance name="removeItem" input={{ sku: item.sku }}>
                  <form action={(formData) => change('removeItem', formData)}>
                    <input type="hidden" name="sku" value={item.sku} />
                    <SubmitButton variant="ghost" className="text-muted-foreground">
                      Remove
                    </SubmitButton>
                  </form>
                </Affordance>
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
        <Link
          to="/checkout"
          className={cn(buttonVariants({ size: 'lg' }), 'mt-6 h-9 w-full text-sm')}
        >
          Check out
        </Link>
        <ul className="mt-6 space-y-1.5 text-xs text-muted-foreground">
          <li>Free shipping on every order</li>
          <li>Free returns within 30 days</li>
          <li>Taxes included where they apply</li>
        </ul>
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

const Page = () => (
  <>
    <div className="flex items-baseline justify-between gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Cart</h1>
      <Link
        to="/"
        className="rounded-sm text-sm text-muted-foreground underline-offset-4 outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        Continue shopping
      </Link>
    </div>
    <Cart />
  </>
)

export const Route = createFileRoute('/cart')({
  loader: () => getCartPage(),
  head: () => ({ meta: [{ title: 'Cart · Acme Store' }] }),
  component: Page,
})
