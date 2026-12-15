import { useEffect, useState } from 'react'
import { affordance } from '@affordances/client'
import { Button } from '@affordances/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@affordances/ui/components/dialog'
import { setConfirm } from '@/lib/client'

// the dialog an agent's `confirm` action waits on: the TanStack example's, as an island in the layout. once
// hydrated it replaces window.confirm as the client's way to ask; a person's own controls never open it
export const ConfirmDialog = () => {
  const [request, setRequest] = useState<{ message: string; resolve: (ok: boolean) => void }>()
  const [open, setOpen] = useState(false)

  useEffect(
    () =>
      setConfirm(
        (message) =>
          new Promise<boolean>((resolve) => {
            setRequest({ message, resolve })
            setOpen(true)
          }),
      ),
    [],
  )
  // the request outlives `open`, so the text stays put while the dialog animates out
  const settle = (ok: boolean) => {
    request?.resolve(ok)
    setOpen(false)
  }

  return (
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
          <Button variant="outline" size="lg" className="h-9 text-sm" onClick={() => settle(false)}>
            Cancel
          </Button>
          <Button
            {...affordance('placeOrder')}
            size="lg"
            className="h-9 text-sm"
            onClick={() => settle(true)}
          >
            Place order
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
