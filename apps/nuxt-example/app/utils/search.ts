// a category's link is a search for it, as in apps/example
export const searchHref = (q: string) => `/search?${new URLSearchParams({ q })}`
