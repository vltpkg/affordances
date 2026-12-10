import { cn } from 'cn'
import { Input } from '@affordances/ui/components/input'

// the header and the search page each carry one, so the id is theirs to pick.
// a plain GET form to /search: every page is a document here, so no client navigation is needed
export const SearchForm = ({
  id = 'q',
  defaultValue,
  className,
}: {
  id?: string
  defaultValue?: string
  className?: string
}) => (
  <search className={cn('w-full sm:w-64', className)}>
    <form action="/search">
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
