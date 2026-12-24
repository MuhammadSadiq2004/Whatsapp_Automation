'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { authFetch, getUserEmail } from '@/lib/auth'
import { ArrowRight, MessageCircle, ShoppingBag, RefreshCw } from '@/components/Icons'
import {
  Alert, Avatar, Badge, Button, ButtonLink, EmptyState, LoadingRows, PageHeader, SearchInput, Segmented, Select, cn, timeAgo, type Tone,
} from '@/components/ui'
import { useConfirm, useToast } from '@/components/ui/feedback'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

type Status = 'pending' | 'confirmed' | 'processing' | 'completed' | 'cancelled'

interface OrderItem {
  name: string
  quantity: number
  unit_price?: number
  line_total?: number
}

interface Order {
  id: string
  contact: string | null
  customer_name: string | null
  conversation_id: string | null
  quantity: number
  description: string | null
  total_price: number | string
  currency: string | null
  items: OrderItem[] | null
  status: Status
  created_at: string
  updated_at: string
}

const STATUS: Record<Status, { label: string; tone: Tone }> = {
  pending: { label: 'New', tone: 'warn' },
  confirmed: { label: 'Confirmed', tone: 'info' },
  processing: { label: 'Preparing', tone: 'violet' },
  completed: { label: 'Completed', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}
const ORDER: Status[] = ['pending', 'confirmed', 'processing', 'completed', 'cancelled']
const FLOW: Status[] = ['pending', 'confirmed', 'processing', 'completed']
// The usual next step for each status (one click)
const NEXT: Partial<Record<Status, { to: Status; label: string }>> = {
  pending: { to: 'confirmed', label: 'Confirm order' },
  confirmed: { to: 'processing', label: 'Start preparing' },
  processing: { to: 'completed', label: 'Mark completed' },
}

type Filter = 'open' | Status | 'all'
const isOpen = (s: Status) => s === 'pending' || s === 'confirmed' || s === 'processing'

const money = (amount: number | string, currency?: string | null) =>
  `${currency ? `${currency} ` : ''}${Number(amount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`

/** Little progress line: New → Confirmed → Preparing → Completed */
function Progress({ status }: { status: Status }) {
  const at = FLOW.indexOf(status)
  return (
    <ol className="flex items-center gap-1.5" aria-label={`Progress: ${STATUS[status].label}`}>
      {FLOW.map((s, i) => (
        <li key={s} className="flex items-center gap-1.5 flex-1 last:flex-none">
          <span className={cn('flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap', i <= at ? 'text-brand-ink' : 'text-faint')}>
            <span className={cn('w-2 h-2 rounded-full', i <= at ? 'bg-brand' : 'bg-line-strong', i === at && 'ring-4 ring-brand/20')} />
            <span className={cn(i !== at && 'hidden sm:inline')}>{STATUS[s].label}</span>
          </span>
          {i < FLOW.length - 1 && <span className={cn('h-px flex-1 min-w-3', i < at ? 'bg-brand' : 'bg-line')} />}
        </li>
      ))}
    </ol>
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
  const [search, setSearch] = useState('')
  const [updating, setUpdating] = useState<string | null>(null)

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

  const setStatus = async (order: Order, status: Status) => {
    if (status === order.status) return
    if (status === 'cancelled') {
      const ok = await confirm({
        title: 'Cancel this order?',
        description: `The order from ${order.customer_name || order.contact || 'this customer'} (${money(order.total_price, order.currency)}) will be marked cancelled. The customer isn't messaged automatically.`,
        confirmLabel: 'Cancel order',
        cancelLabel: 'Keep it',
        danger: true,
      })
      if (!ok) return
    }
    setUpdating(order.id)
    try {
      const response = await authFetch(`${API_BASE_URL}/orders/${order.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok || !data?.success) throw new Error(data?.message || 'Could not update the order')
      setOrders((list) => list.map((o) => (o.id === order.id ? { ...o, ...data.data } : o)))
      toast.success(`Order marked ${STATUS[status].label.toLowerCase()}`)
    } catch (err: any) {
      toast.error('Couldn’t update the order', err.message)
    } finally {
      setUpdating(null)
    }
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length, open: 0 }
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
      if (filter === 'open' ? !isOpen(o.status) : filter !== 'all' && o.status !== filter) return false
      if (!q) return true
      return [o.customer_name, o.contact, o.description, o.id].some((v) => (v || '').toLowerCase().includes(q))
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
        description="Orders customers placed on WhatsApp. Move each one along as you prepare it."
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
              { value: 'completed', label: 'Completed', count: counts.completed },
              { value: 'cancelled', label: 'Cancelled', count: counts.cancelled },
              { value: 'all', label: 'All', count: counts.all },
            ]}
          />
          <SearchInput value={search} onChange={setSearch} placeholder="Search customer or item" className="w-full sm:w-64 sm:ml-auto" />
        </div>
      )}

      {loading ? (
        <div className="card"><LoadingRows rows={4} /></div>
      ) : orders.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ShoppingBag}
            title="No orders yet"
            action={<ButtonLink href="/dashboard/chatbot" variant="primary">Try an order in the test chat</ButtonLink>}
          >
            When a customer orders on WhatsApp and replies YES to the summary, the order appears here.
          </EmptyState>
        </div>
      ) : shown.length === 0 ? (
        <div className="card">
          <EmptyState icon={ShoppingBag} title={search ? 'No matches' : 'Nothing here right now'} compact>
            {search ? `No orders match “${search}”.` : filter === 'open' ? 'Every order is handled. Nice work.' : 'No orders with this status.'}
          </EmptyState>
        </div>
      ) : (
        <>
          {filter === 'open' && counts.open > 0 && (
            <p className="text-sm text-muted mb-3">
              {counts.open} open order{counts.open === 1 ? '' : 's'} worth <span className="font-semibold text-ink">{money(openValue.total, openValue.currency)}</span>
            </p>
          )}
          <ul className="grid gap-3 lg:grid-cols-2">
            {shown.map((order) => {
              const items = Array.isArray(order.items) && order.items.length ? order.items : null
              const next = NEXT[order.status]
              const busy = updating === order.id
              const name = order.customer_name || (order.contact ? `+${order.contact.replace(/^\+/, '')}` : 'Customer')
              return (
                <li key={order.id} className="card flex flex-col">
                  <div className="flex items-start gap-3 p-4 pb-3">
                    <Avatar name={name} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm font-semibold text-ink truncate">{name}</h2>
                        {/* Open orders show their status in the progress line below */}
                        {!isOpen(order.status) && <Badge tone={STATUS[order.status]?.tone} dot>{STATUS[order.status]?.label || order.status}</Badge>}
                      </div>
                      <p className="text-xs text-muted mt-0.5">
                        {order.customer_name && order.contact ? `+${order.contact.replace(/^\+/, '')} · ` : ''}
                        <span title={new Date(order.created_at).toLocaleString()}>{timeAgo(order.created_at)}</span> · #{order.id.slice(0, 8)}
                      </p>
                    </div>
                    <p className="text-lg font-semibold text-ink tabular-nums whitespace-nowrap">{money(order.total_price, order.currency)}</p>
                  </div>

                  <div className="px-4">
                    {items ? (
                      <ul className="rounded-lg bg-subtle/70 ring-1 ring-inset ring-line divide-y divide-line text-sm">
                        {items.map((item, i) => (
                          <li key={i} className="flex justify-between gap-4 px-3 py-2">
                            <span className="text-ink"><span className="text-muted tabular-nums">{item.quantity} ×</span> {item.name}</span>
                            {item.line_total != null && <span className="text-muted tabular-nums">{money(item.line_total, order.currency)}</span>}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      order.description && <p className="text-sm text-ink rounded-lg bg-subtle/70 px-3 py-2">{order.description}</p>
                    )}
                  </div>

                  {isOpen(order.status) && (
                    <div className="px-4 pt-3.5 pb-1">
                      <Progress status={order.status} />
                    </div>
                  )}

                  <div className="mt-auto flex flex-wrap items-center gap-2 p-4 pt-3">
                    {next && (
                      <Button size="sm" variant="primary" loading={busy} onClick={() => setStatus(order, next.to)}>
                        {next.label} {!busy && <ArrowRight className="w-3.5 h-3.5" />}
                      </Button>
                    )}
                    <label className="sr-only" htmlFor={`status-${order.id}`}>Change status</label>
                    <Select
                      id={`status-${order.id}`}
                      value={order.status}
                      disabled={busy}
                      onChange={(e) => setStatus(order, e.target.value as Status)}
                      className="w-auto h-8 py-0 text-[13px]"
                    >
                      {ORDER.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
                    </Select>
                    {order.conversation_id && (
                      <Link
                        href={`/dashboard/inbox?conversation=${order.conversation_id}`}
                        className="tap ml-auto inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
                      >
                        <MessageCircle className="w-4 h-4" /> Open chat
                      </Link>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
