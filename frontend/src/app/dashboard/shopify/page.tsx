'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getUserEmail } from '@/lib/auth'
import { finishShopify } from '@/lib/shopifyApi'
import { ErrorAlert, ButtonLink, PageHeader, Spinner } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { useToast } from '@/components/ui/feedback'

// Shopify's code works once, and React runs effects twice while developing
let handled = ''

/** Shopify sends the owner back here after they approve the connection. */
export default function ShopifyReturnPage() {
  const router = useRouter()
  const toast = useToast()
  const [error, setError] = useState<Problem | null>(null)

  useEffect(() => {
    const query = window.location.search
    const user = getUserEmail()
    if (!user || handled === query && query) return // signed out: the layout opens the login page
    handled = query
    const params = new URLSearchParams(query)
    if (!params.get('code')) {
      // Opened from inside Shopify, or not approved
      const shop = params.get('shop')
      if (shop && !params.get('error')) router.replace(`/dashboard/products?shopify=${encodeURIComponent(shop)}`)
      else setError({ title: 'Your shop isn’t connected', why: 'The connection wasn’t approved in Shopify, so nothing was changed.', fix: 'Try again, and choose Install when Shopify asks.' })
      return
    }
    finishShopify(user, query)
      .then(({ store }) => {
        toast.success(`${store?.shop_name || 'Your shop'} is connected`, 'We’re copying your products now.')
        router.replace('/dashboard/products')
      })
      .catch((err) => setError(problem(err, 'Your shop isn’t connected')))
  }, [router, toast])

  return (
    <div>
      <PageHeader title="Shopify" />
      {error ? (
        <>
          <ErrorAlert problem={error} />
          <div className="mt-4"><ButtonLink href="/dashboard/products?shopify" variant="secondary">Try again</ButtonLink></div>
        </>
      ) : (
        <p className="flex items-center gap-3 text-muted" role="status"><Spinner className="w-5 h-5" label="" />Connecting your shop…</p>
      )}
    </div>
  )
}
