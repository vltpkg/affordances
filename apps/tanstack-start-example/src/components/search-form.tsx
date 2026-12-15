import { useNavigate } from '@tanstack/react-router'
import { cn } from 'cn'
import { Input } from '@affordances/ui/components/input'

// the header and the search page each carry one, so the id is theirs to pick
// a plain GET form to /search; with js it navigates on the client, as next/form does in apps/example
export const SearchForm = ({
  id = 'q',
  defaultValue,
  className,
}: {
  id?: string
  defaultValue?: string
  className?: string
}) => {
  const navigate = useNavigate()
  return (
    <search className={cn('w-full sm:w-64', className)}>
      <form
        action="/search"
        onSubmit={(event) => {
          event.preventDefault()
          const q = new FormData(event.currentTarget).get('q')
          void navigate({ to: '/search', search: { q: typeof q === 'string' ? q : '' } })
        }}
      >
        <label htmlFor={id} className="sr-only">
          Search
        </label>
        <Input
          id={id}
          name="q"
          type="search"
          placeholder="Search products"
          defaultValue={defaultValue}
          className="h-8"
        />
      </form>
    </search>
  )
}
