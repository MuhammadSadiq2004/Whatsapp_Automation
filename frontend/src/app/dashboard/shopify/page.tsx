'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getUserEmail } from '@/lib/auth'
import { finishShopify } from '@/lib/shopifyApi'
import { Alert, ButtonLink, PageHeader, Spinner } from '@/components/ui'
import { useToast } from '@/components/ui/feedback'

// Shopify's code works once, and React runs effects twice while developing
let handled = ''

/** Shopify sends the owner back here after they approve the connection. */
export default function ShopifyReturnPage() {
  const router = useRouter()
  const toast = useToast()
  const [error, setError] = useState<string | null>(null)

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
      else setError('Shopify didn’t approve the connection. Nothing was changed.')
      return
    }
    finishShopify(user, query)
      .then(({ store }) => {
        toast.success(`${store?.shop_name || 'Your shop'} is connected`, 'We’re copying your products now.')
        router.replace('/dashboard/products')
      })
      .catch((err) => setError(err.message))
  }, [router, toast])

  return (
    <div>
      <PageHeader title="Shopify" />
      {error ? (
        <Alert tone="danger" title="Your shop isn’t connected" action={<ButtonLink href="/dashboard/products?shopify" variant="secondary">Try again</ButtonLink>}>
          {error}
        </Alert>
      ) : (
        <p className="flex items-center gap-3 text-muted" role="status"><Spinner className="w-5 h-5" label="" />Connecting your shop…</p>
      )}
    </div>
  )
}
