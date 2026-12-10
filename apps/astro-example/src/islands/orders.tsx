// oxlint-disable nextjs/no-html-link-for-pages -- no next here: astro pages are documents, so links are plain anchors
import { useEffect, useState } from 'react'
import { getOrders, type Order } from '@/lib/shell-api'

// the orders are the person's, so they load in the browser
export const Orders = () => {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    getOrders().then(
      (page) => setOrders(page.orders),
      (e) => setError(String(e)),
    )
  }, [])

  if (!orders)
    return (
      <p className="mt-2 text-muted-foreground" aria-busy="true">
        {error ?? 'Loading your orders…'}
      </p>
    )
  if (!orders.length)
    return (
      <p className="mt-2 text-muted-foreground">
        No orders yet.{' '}
        <a href="/" className="text-foreground underline underline-offset-4">
          Browse the index
        </a>
      </p>
    )

  return (
    <ol className="mt-8 border-t">
      {orders.map((order) => (
        <li
          key={order.id}
          className="grid gap-x-6 gap-y-2 border-b py-5 text-sm sm:grid-cols-[10rem_minmax(0,1fr)_auto]"
        >
          <div className="flex justify-between gap-4 sm:block">
            <p className="font-mono">{order.id}</p>
            <time dateTime={order.placedAt} className="text-muted-foreground">
              {order.placed}
            </time>
          </div>
          <ul className="text-muted-foreground">
            {order.items.map((item) => (
              <li key={`${item.name}-${item.variant}`}>
                <span className="font-mono text-xs tabular-nums">{item.quantity} ×</span>{' '}
                <span className="text-foreground">{item.name}</span>
                {item.variant && `, ${item.variant}`}
              </li>
            ))}
          </ul>
          <p className="font-mono tabular-nums sm:text-right">{order.total}</p>
        </li>
      ))}
    </ol>
  )
}
