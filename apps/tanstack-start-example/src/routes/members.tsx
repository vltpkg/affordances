import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getCookie } from '@tanstack/react-start/server'

// a members-only page, linked from nowhere: the e2e suite checks that its markdown twin is gated as the page is,
// since md renders the twin through the same beforeLoad. a stand-in for a real sign-in: the cookie member=1
const isMember = createServerFn().handler(() => getCookie('member') === '1')

export const Route = createFileRoute('/members')({
  beforeLoad: async () => {
    if (!(await isMember())) throw redirect({ to: '/cart' })
  },
  head: () => ({ meta: [{ title: 'Members · Acme Store' }] }),
  component: () => (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
      <p className="mt-2 text-muted-foreground">Early access to the next small run.</p>
    </>
  ),
})
