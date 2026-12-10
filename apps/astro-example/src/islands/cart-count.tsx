import { useEffect, useState } from 'react'
import { getCart, onCartChange } from '@/lib/shell-api'

// the header's count is per person, and the pages are prerendered, so it loads in the browser
// seam (P2-graph): the graph's cart state feeds this instead of /api/cart
export const CartCount = () => {
  const [count, setCount] = useState<number | null>(null)
  useEffect(() => {
    const stop = onCartChange(setCount)
    getCart().then(
      ({ cart }) => setCount(cart.count),
      () => setCount(null),
    )
    return stop
  }, [])
  // the space keeps the link's name "Cart 2", not "Cart2"
  return <>{count ? ` ${count}` : null}</>
}
