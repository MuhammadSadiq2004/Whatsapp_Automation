'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { connectShopify, disconnectShopify, syncShopify, type ShopifyStatus } from '@/lib/shopifyApi'
import { Check } from '@/components/Icons'
import { Alert, ErrorAlert, Button, Field, Input, Modal, Spinner, plural, timeAgo } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { useConfirm, useToast } from '@/components/ui/feedback'

const Point = ({ children }: { children: ReactNode }) => (
  <li className="flex gap-2.5"><Check className="w-4 h-4 mt-0.5 shrink-0 text-ok-ink" /><span>{children}</span></li>
)

/** Connect, check and disconnect the Shopify shop. Mounted only while open. */
export default function ShopifyConnection({ userUuid, status, shop: suggested = '', onClose, onChange }: {
  userUuid: string
  status: ShopifyStatus
  /** Address to start with, when the owner came from Shopify */
  shop?: string
  onClose: () => void
  onChange: (next: ShopifyStatus) => void
}) {
  const toast = useToast()
  const confirm = useConfirm()
  const { store, configured } = status
  const [shop, setShop] = useState(suggested)
  const [busy, setBusy] = useState<'connect' | 'sync' | 'disconnect' | null>(null)
  const [error, setError] = useState<Problem | null>(null)
  const lost = store?.status === 'needs_reconnect'

  const run = async (name: NonNullable<typeof busy>, action: () => Promise<unknown>) => {
    setBusy(name)
    setError(null)
    try {
      await action()
      setBusy(null)
    } catch (err: any) {
      setError(problem(err, { connect: 'Couldn’t connect your shop', sync: 'Couldn’t copy your products', disconnect: 'Couldn’t disconnect your shop' }[name]))
      setBusy(null)
    }
  }

  const connect = (e?: FormEvent) => {
    e?.preventDefault()
    run('connect', async () => {
      const { url } = await connectShopify(userUuid, store?.shop_domain || shop)
      window.location.assign(url)
      await new Promise(() => {}) // stay busy until the page changes
    })
  }

  const disconnect = async () => {
    const ok = await confirm({
      title: `Disconnect ${store?.shop_name || 'your shop'}?`,
      description: 'Your products stay here with their current prices and stock, and you can edit them again. New WhatsApp orders no longer go to Shopify.',
      confirmLabel: 'Disconnect',
      cancelLabel: 'Keep it',
      danger: true,
    })
    if (!ok) return
    run('disconnect', async () => {
      onChange(await disconnectShopify(userUuid))
      toast.success('Shopify disconnected')
      onClose()
    })
  }

  return (
    <Modal
      open
      onClose={onClose}
      busy={!!busy}
      title={store ? store.shop_name || store.shop_domain : 'Connect your Shopify shop'}
      description={store ? store.shop_domain : 'Manage products and stock in Shopify only. WhatsApp follows.'}
      footer={
        store ? (
          <>
            <Button onClick={disconnect} loading={busy === 'disconnect'} disabled={!!busy} className="sm:mr-auto">Disconnect</Button>
            {lost
              ? <Button variant="primary" onClick={() => connect()} loading={busy === 'connect'} disabled={!!busy || !configured}>Connect again</Button>
              : <Button variant="primary" onClick={() => run('sync', async () => onChange(await syncShopify(userUuid)))} loading={busy === 'sync'} disabled={!!busy || store.syncing}>Sync now</Button>}
          </>
        ) : (
          <>
            <Button onClick={onClose} disabled={!!busy}>{configured ? 'Cancel' : 'Close'}</Button>
            {configured && <Button variant="primary" onClick={() => connect()} loading={busy === 'connect'} disabled={!shop.trim()}>Continue to Shopify</Button>}
          </>
        )
      }
    >
      {error && <ErrorAlert problem={error} className="mb-4" />}

      {store ? (
        <div className="space-y-4 text-sm">
          {lost ? (
            <Alert tone="warn" title="Shopify no longer lets us in">
              Prices and stock aren’t updated until you connect again. New orders wait, and are sent as soon as you do.
            </Alert>
          ) : store.sync_error && !store.syncing ? (
            <Alert tone="warn" title="The last sync didn’t finish">{store.sync_error}</Alert>
          ) : null}
          <dl className="divide-y divide-line border-y border-line">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-muted">Products from Shopify</dt>
              <dd className="font-medium text-ink tabular-nums">{store.products.toLocaleString()}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-muted">Last synced</dt>
              <dd className="font-medium text-ink" aria-live="polite">
                {store.syncing ? <span className="inline-flex items-center gap-2"><Spinner className="w-4 h-4" label="" />Syncing…</span> : store.last_synced_at ? timeAgo(store.last_synced_at) : 'Not yet'}
              </dd>
            </div>
          </dl>
          <p className="text-muted">
            {store.live_updates ? 'Changes in Shopify show up here within seconds.' : 'Changes in Shopify show up here within 15 minutes. Use Sync now when you can’t wait.'}
            {' '}Each size or colour is its own product here.
          </p>
        </div>
      ) : !configured ? (
        <Alert title="Not switched on yet">
          <p>Whoever runs this server has to add the Shopify app’s Client ID and secret first. The app’s redirect address is:</p>
          <p className="mt-2 font-mono text-[13px] break-all select-all">{status.redirect_url}</p>
        </Alert>
      ) : (
        <form onSubmit={connect} className="space-y-5">
          <Field label="Shop address" htmlFor="s-shop" hint="In Shopify: Settings, then Domains. It ends in .myshopify.com.">
            <Input id="s-shop" value={shop} onChange={(e) => setShop(e.target.value)} placeholder="your-shop.myshopify.com" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus />
          </Field>
          <div>
            <p className="text-sm font-medium text-ink mb-2">What happens next</p>
            <ul className="space-y-2 text-sm text-muted">
              <Point>Shopify asks you to approve. We never see your Shopify password.</Point>
              <Point>Active products are copied here with price, stock and photo. From then on you change those in Shopify.</Point>
              <Point>Products you already have here are matched by name or website page. Extra copies from the same page are removed.</Point>
              <Point>WhatsApp orders are created in Shopify as unpaid, and lower the stock there.</Point>
              <Point>The bot stops selling what is out of stock.</Point>
            </ul>
          </div>
        </form>
      )}
    </Modal>
  )
}

/** One line for the Products page: "Demo Shop · 214 products · synced 5 min ago" */
export const shopifySummary = ({ store }: ShopifyStatus) =>
  !store ? '' : store.syncing ? `Reading products from ${store.shop_name || store.shop_domain}…`
    : `${plural(store.products, 'product')} from ${store.shop_name || store.shop_domain}${store.last_synced_at ? `, synced ${timeAgo(store.last_synced_at)}` : ''}`
