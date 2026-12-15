import { useAffordances } from '@/lib/use-affordances'

// the header's count: the server's (the page renders on demand, with the person's cookie), then the client's. a
// page whose graph carries the cart (product, cart, checkout) has the count after every call; on the others, a call
// that changed the cart says so in its delta
export const CartCount = ({ count: initial }: { count: number | null }) => {
  const { graph, lastDelta } = useAffordances()
  const fromGraph = (graph?.entities.cart as { count?: number } | undefined)?.count
  const fromDelta = (lastDelta?.changed?.cart as { count?: number } | undefined)?.count
  const count = fromGraph ?? fromDelta ?? initial
  // the space keeps the link's name "Cart 2", not "Cart2"
  return <>{count ? ` ${count}` : null}</>
}
