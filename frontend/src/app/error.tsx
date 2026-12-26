'use client'

import PageError from '@/components/PageError'

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return <main className="min-h-dvh bg-surface"><PageError error={error} retry={reset} home={{ href: '/', label: 'Go to the home page' }} /></main>
}
