// oxlint-disable nextjs/no-html-link-for-pages -- no next here: astro pages are documents, so links are plain anchors
import { useEffect, useState } from 'react'
import { SubmitButton } from '@/components/submit-button'
import { Totals } from '@/components/totals'
import { getCart, placeOrder, type CartPage } from '@/lib/shell-api'

// the order summary is the person's cart, so it loads in the browser; children are the page's
// static delivery and returns notes, shown beside it once there's something to check out
export const Checkout = ({ children }: { children?: React.ReactNode }) => {
  const [cart, setCart] = useState<CartPage['cart'] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getCart().then(
      (page) => setCart(page.cart),
      (e) => setError(String(e)),
    )
  }, [])

  if (!cart)
    return (
      <p className="mt-2 text-muted-foreground" aria-busy="true">
        {error ?? 'Loading your order…'}
      </p>
    )
  if (!cart.count)
    return (
      <p className="mt-2 text-muted-foreground">
        Nothing to check out yet.{' '}
        <a href="/" className="text-foreground underline underline-offset-4">
          Browse the index
        </a>
      </p>
    )
  const short = cart.items.find((i) => i.quantity > i.stock)

  return (
    <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_16rem] md:gap-12">
      <div>
        <h2 id="order-summary" className="text-sm font-medium">
          Order summary
        </h2>
        <ul aria-labelledby="order-summary" className="mt-3 border-t text-sm">
          {cart.items.map((item) => (
            <li key={item.sku} className="flex items-baseline justify-between gap-4 border-b py-3">
              <div className="min-w-0">
                <p className="font-medium">{item.name}</p>
                <p className="text-muted-foreground">
                  {item.variant && `${item.variant}, `}
                  <span className="font-mono text-xs tabular-nums">
                    {item.quantity} × {item.price}
                  </span>
                </p>
              </div>
              <p className="font-mono tabular-nums">{item.total}</p>
            </li>
          ))}
        </ul>
        <div className="mt-4">
          <Totals count={cart.count} total={cart.subtotal} />
        </div>
        {/* seam (P2-graph): <Affordance name="placeOrder"> wraps this form; the provider's confirm dialog asks agents first */}
        <form
          action={async () => {
            setError(null)
            try {
              await placeOrder()
            } catch (e) {
              setError(e instanceof Error ? e.message : String(e))
              return
            }
            // apps/example's placeOrder redirects to the orders
            location.assign('/account/orders')
          }}
          className="mt-8"
        >
          <SubmitButton size="lg" className="h-9 w-full text-sm" disabled={!!short}>
            Place order
          </SubmitButton>
        </form>
        <p className="mt-3 text-sm text-muted-foreground" role={error ? 'alert' : undefined}>
          {error ??
            (short
              ? `Only ${short.stock} left of ${short.name}. Change the quantity in your cart.`
              : 'This is a demo store. Placing an order reserves the stock, and nothing ships.')}
        </p>
        <a
          href="/cart"
          className="mt-6 inline-block rounded-sm text-sm text-muted-foreground outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          Return to cart
        </a>
      </div>
      {children}
    </div>
  )
}
