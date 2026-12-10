import { Link } from '@tanstack/react-router'

export const NotFound = () => (
  <>
    <h1 className="text-2xl font-semibold tracking-tight">Not found</h1>
    <p className="mt-2 text-muted-foreground">
      There is nothing at this address.{' '}
      <Link to="/" className="text-foreground underline underline-offset-4">
        Back to the index
      </Link>
    </p>
  </>
)
