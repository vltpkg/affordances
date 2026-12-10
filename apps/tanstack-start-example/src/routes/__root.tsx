import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { ThemeProvider } from '@affordances/ui/components/theme-provider'
import { NotFound } from '@/components/not-found'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { getShell } from '@/lib/root.functions'
import appCss from '@/styles/app.css?url'

// seam (P1-md): apps/example also serves /llms.txt and /llms-full.txt, and md for each page; none of it is built here
// seam (P1-graph): apps/example's /api/affordances/graph and md routes, and the graph read on each page's url, go here

const description = 'Studio goods in small runs. A demo store that agents can operate.'

const RootDocument = ({ children }: { children: React.ReactNode }) => (
  // next-themes sets data-theme on <html> before hydration
  <html lang="en" className="h-full antialiased" suppressHydrationWarning>
    {/* oxlint-disable-next-line nextjs/no-head-element -- no next here: start's shell owns the document */}
    <head>
      <HeadContent />
    </head>
    <body className="text-body flex min-h-full flex-col">
      <ThemeProvider>{children}</ThemeProvider>
      <Scripts />
    </body>
  </html>
)

const RootLayout = () => {
  const { cartCount, categories } = Route.useLoaderData()
  return (
    // seam (P1-graph): <Affordances> (AffordancesProvider and its placeOrder confirm dialog) wraps everything here
    <>
      <SiteHeader cartCount={cartCount} categories={categories} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-20 sm:px-6 sm:pt-8">
        {/* seam (P1-graph): <AgentFrame> wraps the outlet, swapping the page for its graph in Agent view */}
        <Outlet />
      </main>
      <SiteFooter categories={categories} />
      {/* seam (P1-graph): <AffordancesDevtools /> renders here in development */}
    </>
  )
}

export const Route = createRootRoute({
  loader: () => getShell(),
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Acme Store' },
      { name: 'description', content: description },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  shellComponent: RootDocument,
  component: RootLayout,
  notFoundComponent: NotFound,
})
