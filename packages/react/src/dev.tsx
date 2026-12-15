'use client'

import { use, useEffect, useRef } from 'react'
import { mountDevtools } from '@affordances/client/dev'
import { ClientContext } from './client-context.ts'

// dev only: ⌥A outlines every affordance on the page with its action name and availability, and shows the last delta
export const AffordancesDevtools = ({
  shortcut = 'KeyA',
}: {
  shortcut?: string
}): React.JSX.Element | null => {
  const affordances = use(ClientContext)
  if (!affordances) throw new Error('useAffordances needs an <AffordancesProvider> above it')
  // the overlay is fixed, so this only holds it in the tree
  const host = useRef<HTMLSpanElement>(null)
  useEffect(
    () => mountDevtools(affordances, { shortcut, container: host.current! }),
    [affordances, shortcut],
  )
  return <span ref={host} style={{ display: 'contents' }} />
}
