import { useSyncExternalStore } from 'react'
import { useFormStatus } from 'react-dom'
import { Button } from '@affordances/ui/components/button'

// false in the server's html, true once the island hydrates
export const useHydrated = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

// disabled while its form's action runs, so a double click doesn't submit twice, and until its island hydrates: a
// server-rendered form whose action is a function can't submit before then, so an early click would be lost
export const SubmitButton = ({ disabled, ...props }: React.ComponentProps<typeof Button>) => {
  const { pending } = useFormStatus()
  const ready = useHydrated()
  return (
    <Button
      type="submit"
      disabled={disabled || pending || !ready}
      aria-busy={pending || undefined}
      {...props}
    />
  )
}
