'use client'

import PageError from '@/components/PageError'

/** The menu stays, so people can go on with another page. */
export default function DashboardError({ error, reset }: { error: Error; reset: () => void }) {
  return <PageError error={error} retry={reset} home={{ href: '/dashboard', label: 'Go to Home' }} />
}
