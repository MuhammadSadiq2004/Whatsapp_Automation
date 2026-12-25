import type { Subscription } from '@/lib/billingApi'
import { cn, plural } from './ui'

/** What the shop should know about its plan now, or null while all is well. */
export function planNotice(plan: Subscription) {
  const trial = plan.plan === 'trial'
  const stopped = 'The bot and campaigns are paused. Customers’ messages still arrive in your Inbox, and you can answer them there.'
  if (plan.ended_reason === 'number_used') return { tone: 'danger' as const, title: 'This WhatsApp number already had a free trial', text: stopped }
  if (plan.status === 'ended') return { tone: 'danger' as const, title: trial ? 'Your free trial has ended' : `Your ${plan.name} month has ended`, text: stopped }
  if (plan.status === 'limit') return { tone: 'danger' as const, title: `You’ve used all ${plural(plan.limit, 'message')}`, text: stopped }
  if (!plan.running_out) return null
  const left = plural(plan.limit - plan.used, 'message')
  const days = plan.days_left === 1 ? 'less than a day' : plural(plan.days_left, 'day')
  return { tone: 'warn' as const, title: `${trial ? 'Free trial' : plan.name}: ${left} and ${days} left`, text: 'After that the bot and campaigns pause.' }
}

/** Messages used, as a bar and in words. */
export function UsageBar({ plan, className }: { plan: Subscription; className?: string }) {
  const share = plan.limit ? Math.min(100, (plan.used / plan.limit) * 100) : 100
  return (
    <div className={className}>
      <p className="flex items-baseline justify-between gap-3 text-[15px]">
        <span className="font-semibold tabular-nums">{plan.used.toLocaleString('en-US')} of {plan.limit.toLocaleString('en-US')} messages used</span>
        <span className="text-sm text-muted tabular-nums">{Math.max(0, plan.limit - plan.used).toLocaleString('en-US')} left</span>
      </p>
      <div className="mt-2 h-2.5 rounded-full bg-line overflow-hidden" aria-hidden>
        <div className={cn('h-full rounded-full', plan.status !== 'active' ? 'bg-danger' : share >= 80 ? 'bg-warn' : 'bg-brand')} style={{ width: `${share}%` }} />
      </div>
    </div>
  )
}
