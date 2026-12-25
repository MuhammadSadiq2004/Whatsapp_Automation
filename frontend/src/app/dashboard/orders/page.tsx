'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { authFetch, getUserEmail } from '@/lib/auth'
import { retryShopifyOrder, type ShopifyOrderFields } from '@/lib/shopifyApi'
import { AlertTriangle, CheckCircle, Clock, Copy, MapPin, MessageCircle, Package, ShoppingBag, RefreshCw } from '@/components/Icons'
import { DispatchDialog, PaymentDialog, type Dispatch } from '@/components/OrderDialogs'
import Slip, { SlipHead } from '@/components/Slip'
import {
  Alert, Button, ButtonLink, EmptyState, LoadingRows, PageHeader, SearchInput, Segmented, Select, cn, timeAgo,
} from '@/components/ui'
import { useConfirm, useToast } from '@/components/ui/feedback'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

type Status = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'completed' | 'cancelled'

interface OrderItem {
  name: string
  quantity: number
  unit_price?: number
  line_total?: number
}

interface Order extends ShopifyOrderFields {
  id: string
  contact: string | null
  customer_name: string | null
  conversation_id: string | null
  quantity: number
  description: string | null
  delivery_address?: string | null
  total_price: number | string
  currency: string | null
  items: OrderItem[] | null
  courier?: string | null
  tracking_number?: string | null
  payment_status?: 'awaiting' | 'review' | 'rejected' | 'paid' | null
  status: Status
  created_at: string
  updated_at: string
}

const STATUS: Record<Status, { label: string; dot: string }> = {
  pending: { label: 'New', dot: 'bg-warn' },
  confirmed: { label: 'Confirmed', dot: 'bg-info' },
  processing: { label: 'Preparing', dot: 'bg-violet' },
  shipped: { label: 'Out for delivery', dot: 'bg-brand' },
  completed: { label: 'Completed', dot: 'bg-ok' },
  cancelled: { label: 'Cancelled', dot: 'bg-faint' },
}
const ORDER: Status[] = ['pending', 'confirmed', 'processing', 'shipped', 'completed', 'cancelled']
/** The usual next step for an order (one click) */
const nextStep = (o: Order): { to: Status; label: string } | null => {
  if (o.status === 'pending') return { to: 'confirmed', label: 'Confirm order' }
  if (o.status === 'confirmed') return { to: 'processing', label: 'Start preparing' }
  // Without an address the customer collects it
  if (o.status === 'processing' && o.delivery_address) return { to: 'shipped', label: 'Send out for delivery' }
  if (o.status === 'processing' || o.status === 'shipped') return { to: 'completed', label: 'Mark completed' }
  return null
}

type Filter = 'open' | 'payment' | Status | 'all'
const isOpen = (s: Status) => s !== 'completed' && s !== 'cancelled'
const paymentToCheck = (o: Order) => o.payment_status === 'review' && o.status !== 'cancelled'

const money = (amount: number | string, currency?: string | null) =>
  `${currency ? `${currency} ` : ''}${Number(amount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`

/** Where the order stands in Shopify. Problems are shown separately. */
const shopifyText = (o: Order) =>
  o.shopify_status === 'waiting' ? 'Waiting for Shopify' : o.shopify_order_name ? `Shopify ${o.shopify_order_name}` : null
const shopifyProblem = (o: Order) =>
  o.shopify_status === 'failed' ? 'Not in Shopify' : o.shopify_status === 'cancel_failed' ? 'Not cancelled in Shopify' : null

const phoneOf = (o: Order) => (o.contact ? `+${o.contact.replace(/^\+/, '')}` : null)

const nameOf = (o: Order) => o.customer_name || phoneOf(o) || 'Customer'

/** Everything a courier or colleague needs, as plain text to paste anywhere. */
const orderText = (o: Order) =>
  [
    `Order ${o.id.slice(0, 8).toUpperCase()}`,
    [o.customer_name, phoneOf(o)].filter(Boolean).join(', '),
    o.delivery_address && `Deliver to: ${o.delivery_address}`,
    o.tracking_number && `Tracking: ${[o.courier, o.tracking_number].filter(Boolean).join(' ')}`,
    o.payment_status && (o.payment_status === 'paid' ? 'Paid' : 'Not paid yet'),
    '',
    ...(o.items?.length ? o.items.map((i) => `${i.quantity} x ${i.name}`) : [o.description || 'No item details']),
    `Total: ${money(o.total_price, o.currency)}`,
  ].filter((line) => line !== null && line !== undefined).join('\n')

// On phones each row becomes a stacked block. The explicit roles keep it a table for screen readers.
const cell = 'block md:table-cell md:align-top md:px-3 md:py-4 md:first:pl-0 md:last:pr-0'

function OrderItems({ order, prices }: { order: Order; prices?: boolean }) {
  const items = Array.isArray(order.items) && order.items.length ? order.items : null
  if (!items) return <p className="text-ink break-words">{order.description || 'No item details'}</p>
  return (
    <ul className="space-y-1">
      {items.map((item, i) => (
        <li key={i} className={cn('flex justify-between gap-4', !prices && 'md:max-w-xs')}>
          <span className="min-w-0 break-words text-ink"><span className="tabular-nums">{item.quantity} ×</span> {item.name}</span>
          {items.length > 1 && item.line_total != null && <span className={cn('text-muted tabular-nums whitespace-nowrap', !prices && 'md:hidden xl:inline')}>{money(item.line_total, order.currency)}</span>}
        </li>
      ))}
    </ul>
  )
}

/** Whether the customer has paid, and the courier's details once the order is out. */
function PaymentAndDelivery({ order, onPayment, onEditDelivery }: { order: Order; onPayment: () => void; onEditDelivery: () => void }) {
  const tracking = [order.courier, order.tracking_number].filter(Boolean).join(' ')
  const payment = order.status === 'cancelled' && order.payment_status !== 'paid' ? null : order.payment_status
  return (
    <>
      {order.status === 'shipped' || tracking ? (
        <div className="mt-2 flex items-start gap-1.5 text-muted md:max-w-xs">
          <Package className="w-4 h-4 mt-0.5 shrink-0" />
          <span className="min-w-0 break-words">
            {tracking || 'No tracking number'}{' '}
            {order.status === 'shipped' && <button type="button" onClick={onEditDelivery} className="link ml-1.5 py-0.5">{tracking ? 'Change' : 'Add'}<span className="sr-only"> tracking details</span></button>}
          </span>
        </div>
      ) : null}
      {payment === 'paid' && <p className="mt-2 flex gap-1.5 text-ok-ink"><CheckCircle className="w-4 h-4 mt-0.5 shrink-0" /> Paid</p>}
      {(payment === 'awaiting' || payment === 'rejected') && (
        <p className="mt-2 flex items-start gap-1.5 text-muted">
          <Clock className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            {payment === 'rejected' ? 'Asked to check the payment' : 'No payment yet'}{' '}
            <button type="button" onClick={onPayment} className="link ml-1.5 py-0.5">Mark paid</button>
          </span>
        </p>
      )}
      {payment === 'review' && (
        <div className="mt-2 flex gap-1.5 text-warn-ink md:max-w-xs">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Payment screenshot to check</p>
            <Button size="sm" className="mt-1.5" onClick={onPayment}>Check payment</Button>
          </div>
        </div>
      )}
    </>
  )
}

function ShopifyProblem({ order, retrying, onRetry }: { order: Order; retrying: boolean; onRetry: () => void }) {
  const problem = shopifyProblem(order)
  if (!problem) return null
  return (
    <div className="mt-2 flex gap-1.5 text-warn-ink md:max-w-xs">
      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="break-words"><span className="font-medium">{problem}.</span> {order.shopify_error}</p>
        <Button size="sm" className="mt-1.5" loading={retrying} onClick={onRetry}>Try again</Button>
      </div>
    </div>
  )
}

/** An order still to be dealt with, as a sheet from the order book: yellow until it's confirmed, white after. */
function OrderTicket({ order, busy, justChanged, retrying, onStatus, onPayment, onRetry, onCopy }: {
  order: Order
  busy: boolean
  justChanged: boolean
  retrying: boolean
  onStatus: (status: Status) => void
  onPayment: () => void
  onRetry: () => void
  onCopy: () => void
}) {
  const phone = phoneOf(order)
  const name = nameOf(order)
  const next = nextStep(order)
  return (
    <Slip paper={order.status === 'pending' ? 'yellow' : 'white'} className="text-sm">
      <SlipHead title={name} stamp={STATUS[order.status].label} pressed={justChanged} />
      <div className="mt-2 flex flex-wrap justify-between gap-x-4 text-[13px] text-muted tabular-nums">
        {order.customer_name && phone && <span>{phone}</span>}
        <span title={new Date(order.created_at).toLocaleString()}>{timeAgo(order.created_at)}</span>
      </div>

      <div className="mt-3.5 text-[15px]"><OrderItems order={order} prices /></div>
      {order.delivery_address && (
        <p className="mt-3 flex gap-1.5 text-muted">
          <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
          <span className="min-w-0 break-words"><span className="sr-only">Deliver to </span>{order.delivery_address}</span>
        </p>
      )}
      <PaymentAndDelivery order={order} onPayment={onPayment} onEditDelivery={() => onStatus('shipped')} />
      <ShopifyProblem order={order} retrying={retrying} onRetry={onRetry} />

      <dl className="mt-4 flex items-baseline justify-between gap-4 border-t border-dashed border-line-strong pt-3">
        <dt className="font-semibold text-ink">Total</dt>
        <dd className="display text-2xl tabular-nums whitespace-nowrap">{money(order.total_price, order.currency)}</dd>
      </dl>

      <div className="mt-4 flex items-center gap-2">
        {next && <Button variant="primary" className="flex-1 min-w-0" loading={busy} onClick={() => onStatus(next.to)}>{next.label}</Button>}
        {order.conversation_id && (
          <ButtonLink href={`/dashboard/inbox?conversation=${order.conversation_id}`} size="icon" icon={MessageCircle} label={`Open the chat with ${name}`} />
        )}
        <Button size="icon" icon={Copy} aria-label={`Copy the order details for ${name}`} title="Copy order details" onClick={onCopy} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 text-[13px] text-muted tabular-nums">
        <p className="min-w-0">
          #{order.id.slice(0, 8).toUpperCase()}
          {shopifyText(order) && <span className="block">{shopifyText(order)}</span>}
        </p>
        {/* Always shows its first line: the stamp says where the order stands */}
        <Select
          aria-label={`Change the status of the order from ${name}`}
          value=""
          disabled={busy}
          onChange={(e) => onStatus(e.target.value as Status)}
          className="h-8 py-0 !pr-2 !w-auto max-w-[9.5rem] text-[13px] shrink-0"
        >
          <option value="" disabled>Change status</option>
          {ORDER.filter((s) => s !== order.status).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
        </Select>
      </div>
    </Slip>
  )
}

export default function OrdersPage() {
  const toast = useToast()
  const confirm = useConfirm()
  const [userEmail] = useState(() => getUserEmail())
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('open')
  const [dispatching, setDispatching] = useState<Order | null>(null)
  const [paying, setPaying] = useState<Order | null>(null)
  const [search, setSearch] = useState('')
  const [updating, setUpdating] = useState<string | null>(null)
  const [retrying, setRetrying] = useState<string | null>(null)
  const [changed, setChanged] = useState<string | null>(null) // its new stamp is pressed on

  const load = useCallback(async () => {
    if (!userEmail) {
      setError('You are signed out. Please log in again.')
      setLoading(false)
      return
    }
    setRefreshing(true)
    try {
      const response = await authFetch(`${API_BASE_URL}/orders/${encodeURIComponent(userEmail)}`)
      const data = await response.json().catch(() => null)
      if (!response.ok || !data?.success) throw new Error(data?.message || `Could not load orders (${response.status})`)
      setOrders(data.data || [])
      setError(null)
    } catch (err: any) {
      setError(err.message?.includes('Failed to fetch') ? 'Cannot reach the server. Is the backend running?' : err.message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [userEmail])

  useEffect(() => {
    load()
    const timer = setInterval(load, 60_000)
    return () => clearInterval(timer)
  }, [load])

  // The home page links straight to the payments
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('show') === 'payment') setFilter('payment')
  }, [])

  /** Ask what is needed first, then save */
  const setStatus = async (order: Order, status: Status) => {
    if (status === 'shipped') return setDispatching(order)
    if (status === order.status) return
    if (status === 'cancelled') {
      const ok = await confirm({
        title: 'Cancel this order?',
        description: `The order from ${order.customer_name || order.contact || 'this customer'} (${money(order.total_price, order.currency)}) will be marked cancelled. The customer is only told if you switched on order messages in WhatsApp & bot.${order.shopify_status === 'sent' ? ' It’s cancelled in Shopify too, and can’t be opened again.' : ''}`,
        confirmLabel: 'Cancel order',
        cancelLabel: 'Keep it',
        danger: true,
      })
      if (!ok) return
    }
    await saveStatus(order, status)
  }

  const saveStatus = async (order: Order, status: Status, dispatch?: Dispatch) => {
    setUpdating(order.id)
    try {
      const response = await authFetch(`${API_BASE_URL}/orders/${order.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, ...dispatch }),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok || !data?.success) throw new Error(data?.message || 'Could not update the order')
      setOrders((list) => list.map((o) => (o.id === order.id ? { ...o, ...data.data } : o)))
      setChanged(order.id)
      setDispatching(null)
      const title = status === order.status ? 'Tracking details saved' : `Order marked ${STATUS[status].label.toLowerCase()}`
      if (data.notified?.sent === false) toast.error(`${title}, but the customer wasn’t told`, data.notified.reason)
      else toast.success(title, data.notified?.sent ? 'The customer has been told on WhatsApp.' : undefined)
    } catch (err: any) {
      toast.error('Couldn’t update the order', err.message)
    } finally {
      setUpdating(null)
    }
  }

  const decidePayment = async (order: Order, paid: boolean) => {
    setUpdating(order.id)
    try {
      const response = await authFetch(`${API_BASE_URL}/orders/${order.id}/payment`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paid }),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok || !data?.success) throw new Error(data?.message || 'Could not update the payment')
      setOrders((list) => list.map((o) => (o.id === order.id ? { ...o, ...data.data } : o)))
      setPaying(null)
      const title = paid ? 'Order marked paid' : 'Payment not accepted'
      if (data.notified?.sent === false) toast.error(`${title}, but the customer wasn’t told`, data.notified.reason)
      else toast.success(title, paid ? 'The customer has been told on WhatsApp.' : 'The customer has been asked to check it and send a new screenshot.')
    } catch (err: any) {
      toast.error('Couldn’t update the payment', err.message)
    } finally {
      setUpdating(null)
    }
  }

  const retryShopify = async (order: Order) => {
    setRetrying(order.id)
    try {
      const saved = await retryShopifyOrder(userEmail, order.id)
      setOrders((list) => list.map((o) => (o.id === order.id ? { ...o, ...saved } : o)))
      if (saved.shopify_status === 'sent') toast.success(`Created in Shopify as ${saved.shopify_order_name}`)
      else if (saved.shopify_status === 'cancelled') toast.success('Cancelled in Shopify')
      else if (saved.shopify_status === 'waiting' || saved.shopify_status === 'cancelling') toast.info('Shopify didn’t answer', 'We’ll keep trying.')
      else toast.error('Shopify still refuses it', saved.shopify_error || undefined)
    } catch (err: any) {
      toast.error('Couldn’t try again', err.message)
    } finally {
      setRetrying(null)
    }
  }

  const copyDetails = async (order: Order) => {
    try {
      await navigator.clipboard.writeText(orderText(order))
      toast.success('Order details copied', 'Paste them to your courier or team.')
    } catch {
      toast.error('Couldn’t copy', 'Your browser blocked access to the clipboard.')
    }
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length, open: 0, payment: orders.filter(paymentToCheck).length }
    for (const s of ORDER) c[s] = 0
    for (const o of orders) {
      c[o.status] = (c[o.status] || 0) + 1
      if (isOpen(o.status)) c.open++
    }
    return c
  }, [orders])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return orders.filter((o) => {
      if (filter === 'open' ? !isOpen(o.status) : filter === 'payment' ? !paymentToCheck(o) : filter !== 'all' && o.status !== filter) return false
      if (!q) return true
      return [o.customer_name, o.contact, o.description, o.delivery_address, o.id, o.shopify_order_name, o.tracking_number].some((v) => (v || '').toLowerCase().includes(q))
    })
  }, [orders, filter, search])

  const openValue = useMemo(() => {
    const open = orders.filter((o) => isOpen(o.status))
    const currency = open.find((o) => o.currency)?.currency || null
    return { total: open.reduce((sum, o) => sum + Number(o.total_price || 0), 0), currency }
  }, [orders])

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Placed by customers on WhatsApp. Move each one along as you prepare it."
        actions={<Button size="sm" variant="ghost" icon={RefreshCw} loading={refreshing} onClick={load}>Refresh</Button>}
      />

      {error && <Alert tone="danger" className="mb-4" onDismiss={() => setError(null)}>{error}</Alert>}

      {orders.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <Segmented
            label="Filter orders"
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'open', label: 'To do', count: counts.open },
              { value: 'pending', label: 'New', count: counts.pending },
              ...(counts.payment || filter === 'payment' ? [{ value: 'payment' as const, label: 'Payments to check', count: counts.payment }] : []),
              { value: 'completed', label: 'Completed', count: counts.completed },
              { value: 'cancelled', label: 'Cancelled', count: counts.cancelled },
              { value: 'all', label: 'All', count: counts.all },
            ]}
          />
          <SearchInput value={search} onChange={setSearch} placeholder="Search customer or item" className="w-full sm:w-64 sm:ml-auto" />
        </div>
      )}

      {loading ? (
        <LoadingRows rows={4} />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No orders yet"
          action={<ButtonLink href="/dashboard/chatbot" variant="primary">Try an order in the test chat</ButtonLink>}
        >
          When a customer orders on WhatsApp and confirms the summary, the order appears here.
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState icon={ShoppingBag} title={search ? 'No matches' : 'Nothing here right now'} compact>
          {search ? `No orders match “${search}”.` : filter === 'open' ? 'Every order is completed or cancelled.' : filter === 'payment' ? 'No payment screenshots are waiting for you.' : 'No orders with this status.'}
        </EmptyState>
      ) : (
        <>
          {filter === 'open' && counts.open > 0 && (
            <p className="flex flex-wrap items-baseline gap-x-3 mb-4 mt-6 text-muted">
              <span className="display text-3xl sm:text-4xl tabular-nums">{money(openValue.total, openValue.currency)}</span>
              in {counts.open} open order{counts.open === 1 ? '' : 's'}
            </p>
          )}
          {filter === 'open' || filter === 'pending' || filter === 'payment' ? (
            <ul aria-label="Orders" className="grid gap-x-6 gap-y-7 items-start sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((order) => (
                <li key={order.id} className="min-w-0">
                  <OrderTicket
                    order={order}
                    busy={updating === order.id}
                    justChanged={changed === order.id}
                    retrying={retrying === order.id}
                    onStatus={(s) => setStatus(order, s)}
                    onPayment={() => setPaying(order)}
                    onRetry={() => retryShopify(order)}
                    onCopy={() => copyDetails(order)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <table role="table" aria-label="Orders" className="block md:table w-full text-sm border-t border-line">
              <thead role="rowgroup" className="sr-only md:not-sr-only md:table-header-group">
                <tr role="row" className="text-left text-[13px] text-muted">
                  {['Customer', 'Items', 'Total', 'Status', 'Next step'].map((h) => (
                    <th key={h} role="columnheader" scope="col" className={cn('font-medium px-3 py-2.5 first:pl-0 last:pr-0', h === 'Total' && 'text-right')}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody role="rowgroup" className="block md:table-row-group">
                {shown.map((order) => {
                  const next = nextStep(order)
                  const busy = updating === order.id
                  const phone = phoneOf(order)
                  const name = nameOf(order)
                  return (
                    <tr key={order.id} role="row" className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-3 py-4 md:py-0 md:table-row border-b md:border-b-0 md:border-t border-line">
                      <td role="cell" className={cell}>
                        <p className="font-semibold text-ink break-words">{name}</p>
                        <p className="text-[13px] text-muted tabular-nums">
                          {order.customer_name && phone && <span className="block">{phone}</span>}
                          <span className="block" title={new Date(order.created_at).toLocaleString()}>{timeAgo(order.created_at)}</span>
                          <span className="block">#{order.id.slice(0, 8).toUpperCase()}</span>
                          {shopifyText(order) && <span className="block">{shopifyText(order)}</span>}
                        </p>
                      </td>
                      <td role="cell" className={cn(cell, 'row-start-2 col-span-2')}>
                        <OrderItems order={order} />
                        {order.delivery_address && (
                          <p className="mt-2 flex gap-1.5 text-muted md:max-w-xs">
                            <MapPin className="w-4 h-4 mt-0.5 shrink-0" />
                            <span className="min-w-0 break-words"><span className="sr-only">Deliver to </span>{order.delivery_address}</span>
                          </p>
                        )}
                        <PaymentAndDelivery order={order} onPayment={() => setPaying(order)} onEditDelivery={() => setDispatching(order)} />
                        <ShopifyProblem order={order} retrying={retrying === order.id} onRetry={() => retryShopify(order)} />
                      </td>
                      <td role="cell" className={cn(cell, 'text-right font-semibold text-ink tabular-nums whitespace-nowrap')}>{money(order.total_price, order.currency)}</td>
                      <td role="cell" className={cn(cell, 'row-start-3 md:!py-3')}>
                        <div className="relative w-40">
                          <span className={cn('absolute left-3 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full pointer-events-none', STATUS[order.status]?.dot)} aria-hidden />
                          <Select
                            aria-label={`Status of the order from ${name}`}
                            value={order.status}
                            disabled={busy}
                            onChange={(e) => setStatus(order, e.target.value as Status)}
                            className="h-9 py-0 pl-7 !pr-2"
                          >
                            {ORDER.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
                          </Select>
                        </div>
                      </td>
                      <td role="cell" className={cn(cell, 'row-start-3 md:!py-3')}>
                        <div className="flex items-center justify-end md:justify-start gap-1">
                          {next && <Button loading={busy} onClick={() => setStatus(order, next.to)}>{next.label}</Button>}
                          <Button variant="ghost" size="icon" icon={Copy} aria-label={`Copy the order details for ${name}`} title="Copy order details" onClick={() => copyDetails(order)} />
                          {order.conversation_id && (
                            <ButtonLink href={`/dashboard/inbox?conversation=${order.conversation_id}`} variant="ghost" size="icon" icon={MessageCircle} label={`Open the chat with ${name}`} />
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </>
      )}

      {dispatching && (
        <DispatchDialog
          name={nameOf(dispatching)}
          courier={dispatching.courier}
          trackingNumber={dispatching.tracking_number}
          correcting={dispatching.status === 'shipped'}
          canNotify={Boolean(dispatching.conversation_id)}
          busy={updating === dispatching.id}
          onClose={() => setDispatching(null)}
          onSave={(d) => saveStatus(dispatching, 'shipped', d)}
        />
      )}
      {paying && (
        <PaymentDialog
          orderId={paying.id}
          name={nameOf(paying)}
          total={money(paying.total_price, paying.currency)}
          hasPicture={paying.payment_status === 'review'}
          busy={updating === paying.id}
          onClose={() => setPaying(null)}
          onDecide={(paid) => decidePayment(paying, paid)}
        />
      )}
    </div>
  )
}
