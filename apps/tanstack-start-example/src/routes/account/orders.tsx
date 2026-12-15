import { createFileRoute, Link } from '@tanstack/react-router'
import { getOrders } from '@/lib/orders.functions'

const Orders = () => {
  const { orders } = Route.useLoaderData()
  if (!orders.length)
    return (
      <p className="mt-2 text-muted-foreground">
        No orders yet.{' '}
        <Link to="/" className="text-foreground underline underline-offset-4">
          Browse the index
        </Link>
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

const Page = () => (
  <>
    <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
    <Orders />
  </>
)

export const Route = createFileRoute('/account/orders')({
  loader: () => getOrders(),
  head: () => ({ meta: [{ title: 'Orders · Acme Store' }] }),
  component: Page,
})
