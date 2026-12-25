'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { getMetaUsage, type MetaUsage as Usage } from '@/lib/overviewApi'
import { Alert, cn } from './ui'

const number = (n: number) => n.toLocaleString('en-US')

/** Shown once most of Meta's free messages are gone. */
export function MetaUsageAlert({ meta, action }: { meta: Usage; action?: boolean }) {
  if (meta.used < meta.free * 0.8) return null
  const over = meta.used >= meta.free
  return (
    <Alert
      tone="warn"
      title={over ? `You’ve used Meta’s ${number(meta.free)} free messages this month` : `${number(meta.used)} of Meta’s ${number(meta.free)} free messages used this month`}
      action={action && <Link href="/dashboard/billing#meta" className="link">See the details</Link>}
    >
      {over ? 'Meta now charges for each reply.' : 'After that Meta charges for each reply.'} Without a payment method in WhatsApp Manager, it stops delivering them.
    </Alert>
  )
}

/** Meta's free messages this month. Nothing for shops that aren't on the official connection. */
export default function MetaUsage({ user }: { user: string }) {
  const [meta, setMeta] = useState<Usage | null>(null)
  useEffect(() => { getMetaUsage(user).then(setMeta).catch(() => {}) }, [user])
  if (!meta) return null
  const over = Math.max(0, meta.used - meta.free)
  return (
    <section aria-labelledby="meta">
      <h2 id="meta" className="scroll-mt-6 text-lg font-semibold">Meta’s free messages</h2>
      <p className="mt-1 text-sm text-muted max-w-2xl">
        Meta delivers {number(meta.free)} replies and order updates a month for free on your number, then bills you for each one. This is separate from your Karoobaat plan.
      </p>
      <div className="mt-4 max-w-xl space-y-4">
        <div>
          <p className="flex items-baseline justify-between gap-3 text-[15px]">
            <span className="font-semibold tabular-nums">{number(Math.min(meta.used, meta.free))} of {number(meta.free)} used this month</span>
            <span className="text-sm text-muted tabular-nums">{over ? `${number(over)} more, charged by Meta` : `${number(meta.free - meta.used)} left`}</span>
          </p>
          <div className="mt-2 h-2.5 rounded-full bg-line overflow-hidden" aria-hidden>
            <div className={cn('h-full rounded-full', meta.used >= meta.free * 0.8 ? 'bg-warn' : 'bg-brand')} style={{ width: `${Math.min(100, (meta.used / meta.free) * 100)}%` }} />
          </div>
        </div>
        <MetaUsageAlert meta={meta} />
        <p className="text-[13px] text-muted">This is our own count of delivered messages. WhatsApp Manager has Meta’s, which can differ a little. Campaign messages aren’t in it: Meta charges for those from the first one.</p>
      </div>
    </section>
  )
}
