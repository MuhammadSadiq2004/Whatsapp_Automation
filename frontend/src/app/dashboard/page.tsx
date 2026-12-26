'use client'

import { useCallback, useEffect, useState, type ComponentType } from 'react'
import Link from 'next/link'
import { getStoredUser } from '@/lib/auth'
import { getOverview, type ActivityItem, type Overview } from '@/lib/overviewApi'
import { Check, Megaphone, MessageCircle, RefreshCw, ShoppingBag } from '@/components/Icons'
import { MetaUsageAlert } from '@/components/MetaUsage'
import { AlertsPrompt, mayShowPrompt, useAlertsSwitch } from '@/components/OwnerAlerts'
import TaskSlips, { type Task } from '@/components/TaskSlips'
import { Alert, Badge, Button, ButtonLink, EmptyState, ErrorAlert, Reveal, PageHeader, Stat, StatRow, cn, plural, timeAgo, type Tone } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { HomeSkeleton } from '@/components/ui/skeletons'

const REFRESH_MS = 60000
const ALERTS_WAIT_MS = 1500 // the page doesn't wait longer than this to know if alerts are on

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
  shipped: { label: 'Out for delivery', tone: 'info' },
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

// Same paper colors as the slips: yellow for orders, pink for complaints, blue for campaigns
const ACTIVITY_PAPER: Record<ActivityItem['type'], string> = { order: 'paper-yellow', ticket: 'paper-pink', campaign: 'paper-blue' }

/** What is waiting for the shop owner right now, most urgent first. */
function getTasks(data: Overview) {
  const { needs_human, pending_orders, payments_to_check = 0, customers } = data.numbers
  const tasks: Task[] = []
  if (needs_human) {
    tasks.push({
      paper: 'pink', count: number(needs_human), title: needs_human === 1 ? 'customer is waiting for a person' : 'customers are waiting for a person',
      text: needs_human === 1 ? 'The bot has stopped replying in this chat.' : 'The bot has stopped replying in these chats.', action: 'Open Inbox', href: '/dashboard/inbox',
    })
  }
  // Before the first customer this is only a setup step, shown below
  if (!data.whatsapp.connected && customers) {
    tasks.push({ paper: 'pink', title: 'WhatsApp is not connected', text: 'The bot can’t receive or answer messages.', action: 'Reconnect', href: '/dashboard/chatbot?view=number' })
  }
  if (payments_to_check) {
    tasks.push({
      paper: 'pink', count: number(payments_to_check), title: payments_to_check === 1 ? 'payment to check' : 'payments to check',
      text: 'Customers sent a screenshot. See if the money arrived.', action: 'Check payments', href: '/dashboard/orders?show=payment',
    })
  }
  if (pending_orders) {
    tasks.push({
      paper: 'yellow', count: number(pending_orders), title: pending_orders === 1 ? 'new order to confirm' : 'new orders to confirm',
      text: pending_orders === 1 ? 'The customer has already said yes.' : 'Customers have already said yes to these.', action: 'Open Orders', href: '/dashboard/orders',
    })
  }
  return tasks
}

export default function DashboardPage() {
  const [user] = useState(() => getStoredUser())
  const [data, setData] = useState<Overview | null>(null)
  const [error, setError] = useState<Problem | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const alerts = useAlertsSwitch(user?.email ?? '')
  const [waited, setWaited] = useState(false)
  // Settled once, when the page appears: a late answer must not push the page down
  const [askAlerts, setAskAlerts] = useState<boolean | null>(null)

  const load = useCallback(async (): Promise<void> => {
    if (!user) return
    setRefreshing(true)
    try {
      setData(await getOverview(user.email))
      setError(null)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t load your dashboard', load))
    } finally {
      setRefreshing(false)
    }
  }, [user])

  useEffect(() => {
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])

  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), ALERTS_WAIT_MS)
    return () => clearTimeout(timer)
  }, [])

  const alertsKnown = alerts.status !== 'loading'
  if (data && askAlerts === null && (alertsKnown || waited)) setAskAlerts(alertsKnown)

  const n = data?.numbers
  const tasks = data ? getTasks(data) : []
  const stepsDone = data?.setup.filter((s) => s.done).length ?? 0
  const setupComplete = !!data && stepsDone === data.setup.length
  const nextStep = data?.setup.find((s) => !s.done)
  const title = !data ? 'Home' : tasks.length ? 'Needs your attention' : setupComplete ? 'All caught up' : 'Get your bot ready'

  return (
    <div>
        <PageHeader
          title={<span key={title} className="block animate-in">{title}</span>}
          description={data && !tasks.length && setupComplete ? 'No chats or new orders are waiting for you.' : undefined}
          actions={<Button variant="ghost" size="sm" icon={RefreshCw} onClick={load} loading={refreshing}>Refresh</Button>}
        />

        {error && <ErrorAlert problem={error} className="mb-6" />}

      <Reveal className="space-y-10" loading={!data || askAlerts === null} failed={!!error} skeleton={<HomeSkeleton prompt={mayShowPrompt()} />}>
        {() => data && n && (
          <>
            {(tasks.length > 0 || data.meta) && (
            <div>
              {tasks.length > 0 && <TaskSlips tasks={tasks} />}
              {data.meta && <div className={cn(tasks.length > 0 && 'mt-6')}><MetaUsageAlert meta={data.meta} action /></div>}
            </div>
            )}

      {!setupComplete && (
        <section aria-labelledby="setup" className="rounded-2xl bg-canvas p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="setup" className="text-lg font-semibold text-ink">Finish setting up</h2>
            <p className="text-sm text-muted tabular-nums">{stepsDone} of {data.setup.length} done</p>
          </div>
          <div className="mt-3 flex gap-1.5" aria-hidden>
            {data.setup.map((step, i) => <span key={step.key} className={cn('h-2 flex-1 rounded-full', i < stepsDone ? 'bg-brand' : 'bg-line-strong')} />)}
          </div>
          <ol className="mt-3 divide-y divide-line">
            {data.setup.map((step, i) => (
              <li key={step.key}>
                <Link href={step.key === 'whatsapp' ? '/dashboard/chatbot?view=number' : step.href} className={cn('tap flex items-center gap-3 text-sm', step === nextStep ? 'my-2 -mx-3 px-3 py-2.5 rounded-lg bg-surface ring-1 ring-line hover:ring-line-strong' : 'py-2.5', step.done ? 'text-muted' : 'text-ink hover:text-brand-ink')}>
                  <span
                    className={cn(
                      'w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-xs font-semibold tabular-nums border',
                      step.done ? 'border-transparent text-ok-ink' : 'border-control text-ink'
                    )}
                    aria-hidden
                  >
                    {step.done ? <Check className="w-4 h-4" /> : i + 1}
                  </span>
                  <span className={cn('flex-1', step === nextStep && 'font-semibold')}>{step.label}{step.done && <span className="sr-only"> (done)</span>}</span>
                  {step === nextStep && <span className="inline-flex items-center h-8 px-3 rounded-lg bg-brand text-on-brand text-[13px] font-medium" aria-hidden>Start</span>}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* One thing at a time: first the setup */}
      {setupComplete && askAlerts && <AlertsPrompt alerts={alerts} />}

      <section aria-labelledby="numbers">
        <h2 id="numbers" className="text-lg font-semibold text-ink mb-3">Last {data.days} days</h2>
        <StatRow label="Numbers">
          <Stat label="Customers" value={number(n.customers)} hint={`${plural(n.incoming, 'message')}, ${plural(n.replies, 'reply', 'replies')}`} href="/dashboard/inbox" />
          <Stat label="Orders" value={number(n.orders)} hint={n.pending_orders ? `${number(n.pending_orders)} to confirm` : 'None to confirm'} href="/dashboard/orders" />
          <Stat label="Order value" value={money(n.revenue, n.currency)} hint="Without cancelled orders" href="/dashboard/orders" />
          <Stat label="Open complaints" value={number(n.open_tickets)} hint={`${number(n.resolved_tickets)} resolved`} href="/dashboard/analytics" />
        </StatRow>
        <p className="text-[13px] text-muted mt-3">
          {plural(n.contacts, 'subscribed contact')}, {plural(n.products, 'product')}
          {n.sending_campaigns ? `, ${plural(n.sending_campaigns, 'campaign')} sending` : ''}
        </p>
      </section>

      <section aria-labelledby="activity">
        <h2 id="activity" className="text-lg font-semibold text-ink mb-3">Recent activity</h2>
        {!data.activity.length ? (
          <EmptyState icon={ShoppingBag} title="Nothing yet" compact action={<ButtonLink href="/dashboard/chatbot" size="sm">Try the bot</ButtonLink>}>
            Orders, complaints and campaigns show up here.
          </EmptyState>
        ) : (
          <ul className="border-t border-line divide-y divide-line">
            {data.activity.map((item, i) => {
              const Icon = ACTIVITY_ICON[item.type]
              const status = STATUS[item.status] || { label: item.status, tone: 'neutral' as Tone }
              return (
                <li key={`${item.type}-${i}`}>
                  <Link href={item.href} className="flex items-start sm:items-center gap-3 py-3 hover:bg-subtle transition-colors focus-visible:-outline-offset-2">
                    <span className={cn('shrink-0', ACTIVITY_PAPER[item.type])}>
                      <span className="flex w-9 h-9 items-center justify-center rounded-md bg-surface text-ink"><Icon className="w-[18px] h-[18px]" /></span>
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium text-ink truncate">{item.title}</span>
                      <span className="block text-[13px] text-muted truncate">{item.detail}</span>
                    </span>
                    <span className="flex flex-col sm:flex-row items-end sm:items-center gap-1 sm:gap-3 shrink-0">
                      <Badge tone={status.tone}>{status.label}</Badge>
                      <span className="text-[13px] text-muted whitespace-nowrap sm:w-20 text-right">{timeAgo(item.at)}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
          </>
        )}
      </Reveal>
    </div>
  )
}
