import { Affordance, AffordancesProvider } from '@affordances/react'
import { useRouter, useRouterState } from '@tanstack/react-router'
import { createContext, use, useCallback, useState } from 'react'
import { Button } from '@affordances/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@affordances/ui/components/dialog'

const PathContext = createContext('/')
// the page's path and query, as the agent view requests it
export const usePagePath = () => use(PathContext)

// apps/example's provider, on start's router. a person's own controls call actions with { via: 'ui' } (UI mode, a
// server action's rules); agents call through the WebMCP tools it registers, and `confirm` asks the person first
export const Affordances = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter()
  // the path and query the graph and the tools follow; the router has them on the server and the client alike
  const path = useRouterState({ select: (s) => s.location.pathname + s.location.searchStr })
  const [request, setRequest] = useState<{ message: string; resolve: (ok: boolean) => void }>()
  const [open, setOpen] = useState(false)

  const confirm = useCallback(
    (message: string) =>
      new Promise<boolean>((resolve) => {
        setRequest({ message, resolve })
        setOpen(true)
      }),
    [],
  )
  // the request outlives `open`, so the text stays put while the dialog animates out
  const settle = (ok: boolean) => {
    request?.resolve(ok)
    setOpen(false)
  }

  return (
    <AffordancesProvider
      path={path}
      confirm={confirm}
      onDelta={async (delta) => {
        // the loaders read the store, so rerunning them shows the change (the header's count included)
        await router.invalidate()
        if (delta.redirect) await router.navigate({ href: delta.redirect })
      }}
    >
      <PathContext value={path}>{children}</PathContext>
      <Dialog open={open} onOpenChange={(next) => !next && settle(false)}>
        <DialogContent showCloseButton={false} className="gap-6 p-5 sm:max-w-sm">
          <DialogHeader className="gap-2">
            <DialogTitle className="text-base font-semibold tracking-tight">
              Place this order?
            </DialogTitle>
            <DialogDescription className="text-sm text-pretty text-foreground">
              {request?.message}
            </DialogDescription>
            <p className="text-sm text-muted-foreground">
              An agent on this page asked to do this. Nothing happens unless you approve.
            </p>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="lg"
              className="h-9 text-sm"
              onClick={() => settle(false)}
            >
              Cancel
            </Button>
            <Affordance name="placeOrder">
              <Button size="lg" className="h-9 text-sm" onClick={() => settle(true)}>
                Place order
              </Button>
            </Affordance>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AffordancesProvider>
  )
}
