'use client'

import { useCallback, useEffect, useState, type ComponentType } from 'react'
import Link from 'next/link'
import { getStoredUser } from '@/lib/auth'
import { getOverview, type ActivityItem, type Overview } from '@/lib/overviewApi'
import {
  ArrowRight,
  Bot,
  Check,
  Megaphone,
  MessageCircle,
  Package,
  RefreshCw,
  ShoppingBag,
  Users,
} from '@/components/Icons'
import { Alert, Badge, Button, ButtonLink, Card, CardHeader, EmptyState, PageHeader, Skeleton, Stat, cn, plural, timeAgo, type Tone } from '@/components/ui'

const REFRESH_MS = 60000

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

const number = (n: number) => n.toLocaleString('en-US')
const money = (n: number, currency: string | null) =>
  `${currency ? `${currency} ` : ''}${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`

const STATUS: Record<string, { label: string; tone: Tone }> = {
  needs_human: { label: 'Needs a person', tone: 'danger' },
  open: { label: 'Open', tone: 'warn' },
  resolved: { label: 'Resolved', tone: 'ok' },
  pending: { label: 'New', tone: 'warn' },
  confirmed: { label: 'Confirmed', tone: 'info' },
  processing: { label: 'Preparing', tone: 'violet' },
  completed: { label: 'Completed', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  sending: { label: 'Sending', tone: 'info' },
  paused: { label: 'Paused', tone: 'warn' },
  draft: { label: 'Draft', tone: 'neutral' },
}

const ACTIVITY_ICON: Record<ActivityItem['type'], ComponentType<{ className?: string }>> = {
  order: ShoppingBag,
  ticket: MessageCircle,
  campaign: Megaphone,
}

const quickActions = [
  { name: 'Reply to customers', href: '/dashboard/inbox', icon: MessageCircle, description: 'Chats the bot handed to you' },
  { name: 'Test the bot', href: '/dashboard/chatbot', icon: Bot, description: 'Try it before customers do' },
  { name: 'Add products', href: '/dashboard/products', icon: Package, description: 'What the bot can sell' },
  { name: 'Send a campaign', href: '/dashboard/campaigns', icon: Megaphone, description: 'Message subscribed customers' },
]

export default function DashboardPage() {
  const [user] = useState(() => getStoredUser())
  const [data, setData] = useState<Overview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    if (!user) return
    setRefreshing(true)
    try {
      setData(await getOverview(user.email))
      setError(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setRefreshing(false)
    }
  }, [user])

  useEffect(() => {
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])

  const firstName = user?.name?.split(' ')[0]
  const n = data?.numbers
  const stepsDone = data?.setup.filter((s) => s.done).length ?? 0
  const setupComplete = !!data && stepsDone === data.setup.length
  const nextStep = data?.setup.find((s) => !s.done)

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
        description={`Here's how your WhatsApp shop did in the last ${data?.days ?? 30} days.`}
        actions={
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load} loading={refreshing} aria-label="Refresh numbers">
            Refresh
          </Button>
        }
      />

      {error && (
        <Alert tone="danger" title="Couldn't load your dashboard" action={<Button size="sm" onClick={load}>Try again</Button>}>
          {error}
        </Alert>
      )}

      {n && n.needs_human > 0 && (
        <Link
          href="/dashboard/inbox"
          className="group flex items-center gap-4 rounded-xl bg-danger-soft ring-1 ring-inset ring-danger/20 p-4 transition-colors hover:ring-danger/40"
        >
          <span className="relative flex w-10 h-10 shrink-0 rounded-full bg-danger text-white items-center justify-center font-semibold tabular-nums">
            {n.needs_human}
            <span className="absolute inset-0 rounded-full ring-4 ring-danger/20 animate-pulse" />
          </span>
          <span className="flex-1 min-w-0 text-sm">
            <span className="block font-semibold text-danger-ink">
              {n.needs_human === 1 ? 'A customer is' : `${n.needs_human} customers are`} waiting for you
            </span>
            <span className="block text-danger-ink/80">The bot stopped replying to them so a person can step in.</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-sm font-semibold text-danger-ink">
            Open Inbox <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      )}

      {data && !setupComplete && (
        <Card className="overflow-hidden">
          <div className="flex flex-col lg:flex-row">
            <div className="lg:w-80 shrink-0 p-5 lg:border-r border-b lg:border-b-0 border-line bg-gradient-to-br from-brand-soft/80 to-transparent">
              <Badge tone="brand">Getting started</Badge>
              <h2 className="text-lg font-semibold text-ink mt-3">Get your bot ready for customers</h2>
              <p className="text-sm text-muted mt-1">
                {stepsDone} of {data.setup.length} steps done.{nextStep ? ` Next: ${nextStep.label}.` : ''}
              </p>
              <div className="h-2 bg-line rounded-full overflow-hidden mt-4" role="progressbar" aria-valuenow={stepsDone} aria-valuemin={0} aria-valuemax={data.setup.length} aria-label="Setup progress">
                <div className="h-full bg-brand rounded-full transition-all" style={{ width: `${(stepsDone / data.setup.length) * 100}%` }} />
              </div>
              {nextStep && (
                <ButtonLink href={nextStep.href} variant="primary" size="sm" className="mt-4">
                  Continue setup <ArrowRight className="w-4 h-4" />
                </ButtonLink>
              )}
            </div>
            <ol className="flex-1 p-2 grid sm:grid-cols-2 gap-1 content-start">
              {data.setup.map((step, i) => (
                <li key={step.key}>
                  <Link
                    href={step.href}
                    className={cn(
                      'group flex items-center gap-3 p-3 rounded-lg transition-colors',
                      step.done ? 'text-faint' : 'text-ink hover:bg-subtle'
                    )}
                  >
                    <span
                      className={cn(
                        'w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-xs font-semibold',
                        step.done ? 'bg-ok text-white' : step === nextStep ? 'ring-2 ring-brand text-brand-ink' : 'ring-1 ring-line-strong text-muted'
                      )}
                    >
                      {step.done ? <Check className="w-3.5 h-3.5" /> : i + 1}
                    </span>
                    <span className={cn('text-sm flex-1', step.done && 'line-through')}>{step.label}</span>
                    {!step.done && <ArrowRight className="w-4 h-4 text-faint opacity-0 group-hover:opacity-100 transition-opacity" />}
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <Stat
          label="Customers"
          value={n ? number(n.customers) : '–'}
          hint={n ? `${number(n.incoming)} messages · ${number(n.replies)} replies` : undefined}
          href="/dashboard/inbox"
          icon={Users}
          tone="brand"
          loading={!data && !error}
        />
        <Stat
          label="Orders"
          value={n ? number(n.orders) : '–'}
          hint={n ? (n.pending_orders ? `${number(n.pending_orders)} waiting to be confirmed` : 'None waiting') : undefined}
          href="/dashboard/orders"
          icon={ShoppingBag}
          tone="info"
          loading={!data && !error}
        />
        <Stat
          label="Order value"
          value={n ? money(n.revenue, n.currency) : '–'}
          hint="Excluding cancelled orders"
          href="/dashboard/orders"
          icon={Package}
          tone="violet"
          loading={!data && !error}
        />
        <Stat
          label="Open complaints"
          value={n ? number(n.open_tickets) : '–'}
          hint={n ? `${number(n.needs_human)} need a person · ${number(n.resolved_tickets)} resolved` : undefined}
          href="/dashboard/analytics"
          icon={MessageCircle}
          tone={n?.needs_human ? 'danger' : 'warn'}
          loading={!data && !error}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2">
          <CardHeader title="Recent activity" description="New orders, complaints and campaigns" />
          {!data ? (
            <div className="px-5 pb-5 space-y-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="w-9 h-9 rounded-lg" />
                  <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-1/3" /><Skeleton className="h-3 w-1/2" /></div>
                </div>
              ))}
            </div>
          ) : data.activity.length === 0 ? (
            <EmptyState icon={ShoppingBag} title="Nothing yet" compact action={<ButtonLink href="/dashboard/chatbot" size="sm">Try the bot</ButtonLink>}>
              When customers order or complain on WhatsApp, it shows up here.
            </EmptyState>
          ) : (
            <ul className="px-2 pb-2">
              {data.activity.map((item, i) => {
                const Icon = ACTIVITY_ICON[item.type]
                const status = STATUS[item.status] || { label: item.status, tone: 'neutral' as Tone }
                return (
                  <li key={`${item.type}-${i}`}>
                    <Link href={item.href} className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-subtle transition-colors">
                      <span className="w-9 h-9 rounded-lg bg-subtle ring-1 ring-inset ring-line flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-muted" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium text-ink truncate">{item.title}</span>
                        <span className="block text-xs text-muted truncate">{item.detail}</span>
                      </span>
                      <Badge tone={status.tone} className="hidden sm:inline-flex">{status.label}</Badge>
                      <span className="text-xs text-faint whitespace-nowrap w-16 text-right">{timeAgo(item.at)}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Quick actions" />
          <div className="px-2 pb-2">
            {quickActions.map((action) => {
              const Icon = action.icon
              return (
                <Link key={action.name} href={action.href} className="group flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-subtle transition-colors">
                  <span className="w-9 h-9 rounded-lg bg-brand-soft text-brand-ink flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-medium text-ink">{action.name}</span>
                    <span className="block text-xs text-muted">{action.description}</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-faint group-hover:text-muted group-hover:translate-x-0.5 transition-all" />
                </Link>
              )
            })}
          </div>
          {n && (
            <p className="px-5 py-3.5 border-t border-line text-xs text-muted">
              {plural(n.contacts, 'subscribed contact')} · {plural(n.products, 'product')}
              {n.sending_campaigns ? ` · ${plural(n.sending_campaigns, 'campaign')} sending` : ''}
            </p>
          )}
        </Card>
      </div>
    </div>
  )
}
