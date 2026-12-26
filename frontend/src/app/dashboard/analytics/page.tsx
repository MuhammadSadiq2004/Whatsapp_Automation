'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getUserEmail } from '@/lib/auth'
import { getSupportAnalytics, type SupportAnalytics } from '@/lib/analyticsApi'
import Link from 'next/link'
import { CheckCircle, Clock, RefreshCw } from '@/components/Icons'
import { Alert, Badge, Button, ButtonLink, EmptyState, ErrorAlert, Reveal, PageHeader, Segmented, Stat, StatRow, cn, plural, type Tone } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { ChartsSkeleton } from '@/components/ui/skeletons'

// Chart colors: checked for contrast and color blindness on the light and dark card backgrounds
const SERIES = { opened: '#338ced', resolved: '#e76624' }
const MOOD = { positive: '#338ced', neutral: 'rgb(var(--faint))', negative: '#eb6263' }
const BAR = '#338ced'

const CATEGORY_LABELS: Record<string, string> = {
  delivery: 'Delivery',
  product_quality: 'Product quality',
  wrong_item: 'Wrong item',
  payment_refund: 'Payment / refund',
  pricing: 'Pricing',
  service: 'Service',
  human_request: 'Asked for a person',
  other: 'Other',
}

const SEVERITY_TONE: Record<string, Tone> = { high: 'danger', medium: 'warn', low: 'neutral' }

const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
]

const REFRESH_MS = 30000

function localDate(d: Date) {
  const offset = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - offset).toISOString().slice(0, 10)
}

function rangeFor(days: number) {
  const to = new Date()
  const from = new Date(to.getTime() - (days - 1) * 24 * 60 * 60 * 1000)
  return { from: localDate(from), to: localDate(to) }
}

function formatDuration(minutes: number | null) {
  if (minutes === null) return '–'
  if (minutes < 60) return `${Math.round(minutes)} min`
  const hours = minutes / 60
  if (hours < 48) return `${hours < 10 ? hours.toFixed(1) : Math.round(hours)} h`
  return `${Math.round(hours / 24)} days`
}

function shortDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function niceMax(value: number) {
  if (value <= 4) return 4
  const step = Math.pow(10, Math.floor(Math.log10(value)))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * step >= value) return m * step
  return 10 * step
}

// ---------------------------------------------------------------------------

function TrendChart({ trend }: { trend: SupportAnalytics['trend'] }) {
  const [hover, setHover] = useState<number | null>(null)
  const width = 1000
  const height = 240
  const pad = { top: 12, right: 8, bottom: 26, left: 32 }
  const plotW = width - pad.left - pad.right
  const plotH = height - pad.top - pad.bottom
  const max = niceMax(Math.max(1, ...trend.map((d) => Math.max(d.opened, d.resolved))))
  const slot = plotW / trend.length
  const barW = Math.max(1, Math.min(16, (slot - 6) / 2 - 1))
  const y = (v: number) => pad.top + plotH - (v / max) * plotH
  const labelEvery = Math.ceil(trend.length / 10)
  const ticks = [0, max / 2, max]

  const bar = (x: number, v: number, color: string) => {
    if (v === 0) return null
    const h = Math.max(2, (v / max) * plotH)
    const top = pad.top + plotH - h
    const r = Math.min(4, barW / 2, h)
    // Rounded top, square bottom on the baseline
    return (
      <path
        d={`M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${top + h} Z`}
        fill={color}
      />
    )
  }

  const hovered = hover !== null ? trend[hover] : null
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Complaints opened and resolved per day">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="rgb(var(--line))" strokeWidth={1} />
            <text x={pad.left - 6} y={y(t) + 4} textAnchor="end" fontSize={12} fill="rgb(var(--muted))">{t}</text>
          </g>
        ))}
        {trend.map((d, i) => {
          const x0 = pad.left + i * slot + (slot - (barW * 2 + 2)) / 2
          return (
            <g key={d.date}>
              {hover === i && <rect x={pad.left + i * slot} y={pad.top} width={slot} height={plotH} fill="rgb(var(--ink))" opacity={0.06} />}
              {bar(x0, d.opened, SERIES.opened)}
              {bar(x0 + barW + 2, d.resolved, SERIES.resolved)}
              {i % labelEvery === 0 && (
                <text x={pad.left + i * slot + slot / 2} y={height - 8} textAnchor="middle" fontSize={12} fill="rgb(var(--muted))">{shortDate(d.date)}</text>
              )}
              {/* Hit target: the whole day column */}
              <rect
                x={pad.left + i * slot}
                y={pad.top}
                width={slot}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
              />
            </g>
          )
        })}
      </svg>
      {hovered && hover !== null && (
        <div
          className="absolute top-0 pointer-events-none bg-surface border border-line-strong rounded-lg px-3 py-2 text-xs shadow-pop"
          style={{ left: `${Math.min(80, Math.max(0, ((pad.left + hover * slot) / width) * 100))}%` }}
        >
          <p className="text-ink font-medium mb-1">{shortDate(hovered.date)}</p>
          <p className="text-ink flex items-center gap-2"><span className="w-2 h-2 rounded-sm" style={{ background: SERIES.opened }} />Opened: {hovered.opened}</p>
          <p className="text-ink flex items-center gap-2"><span className="w-2 h-2 rounded-sm" style={{ background: SERIES.resolved }} />Resolved: {hovered.resolved}</p>
        </div>
      )}
    </div>
  )
}

function MoodBar({ mood }: { mood: SupportAnalytics['activity']['mood'] }) {
  const parts = [
    { key: 'positive', label: 'Happy', value: mood.positive, color: MOOD.positive },
    { key: 'neutral', label: 'Neutral', value: mood.neutral, color: MOOD.neutral },
    { key: 'negative', label: 'Unhappy', value: mood.negative, color: MOOD.negative },
  ]
  const total = parts.reduce((s, p) => s + p.value, 0)
  if (!total) return <p className="text-sm text-muted">No mood to show yet.</p>
  return (
    <div className="space-y-3">
      <div className="flex h-4 w-full gap-[2px] rounded overflow-hidden">
        {parts.filter((p) => p.value > 0).map((p) => (
          <div key={p.key} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} title={`${p.label}: ${p.value}`} />
        ))}
      </div>
      <div className="flex gap-4 flex-wrap text-sm">
        {parts.map((p) => (
          <span key={p.key} className="flex items-center gap-2 text-ink">
            <span className="w-3 h-3 rounded-sm" style={{ background: p.color }} />
            {p.label} <span className="text-ink font-medium">{Math.round((p.value / total) * 100)}%</span>
            <span className="text-faint">({p.value})</span>
          </span>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------

export default function SupportAnalyticsPage() {
  const [userUuid] = useState(() => getUserEmail())
  const [days, setDays] = useState(30)
  const [data, setData] = useState<SupportAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Problem | null>(null)
  const [showTable, setShowTable] = useState(false)

  const lastRequest = useRef(0)
  const load = useCallback(async (): Promise<void> => {
    if (!userUuid) return
    const request = ++lastRequest.current
    try {
      const { from, to } = rangeFor(days)
      const result = await getSupportAnalytics(userUuid, from, to)
      if (request !== lastRequest.current) return // another period was chosen
      setData(result)
      setError(null)
    } catch (err: any) {
      if (request === lastRequest.current) setError(problem(err, 'Couldn’t load your numbers', load))
    } finally {
      setLoading(false)
    }
  }, [userUuid, days])

  useEffect(() => {
    setLoading(true)
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])

  const t = data?.tiles
  // One plain sentence before the numbers
  const headline = !t
    ? ''
    : t.total_tickets === 0
      ? ''
      : `${t.resolved} of ${t.total_tickets} tickets resolved${data?.common_issues[0] ? `. Most common: ${(CATEGORY_LABELS[data.common_issues[0].category] || data.common_issues[0].category).toLowerCase()}` : ''}.`
  const quiet = !!data && !!t && t.total_tickets === 0 && !data.queue.length && data.trend.every((d) => !d.opened && !d.resolved)
  const maxIssue = Math.max(1, ...(data?.common_issues.map((i) => i.count) || [1]))

  return (
    <div className="space-y-10">
      <PageHeader
        title="Support analytics"
        description={headline || 'Complaints, how fast they were solved, and what customers need help with.'}
        actions={
          <>
            <Segmented label="Period" value={String(days)} onChange={(v) => setDays(Number(v))} items={RANGES} />
            <Button size="icon" variant="ghost" onClick={() => load()} aria-label="Refresh"><RefreshCw className="w-4 h-4" /></Button>
          </>
        }
      />

      {error && <ErrorAlert problem={error} />}

      <Reveal
        className="space-y-10"
        loading={!data}
        failed={!!error}
        skeleton={
          <>
          <StatRow label="Summary">
            {['Waiting for a person now', 'Complaints', 'Resolved', 'Typical time to resolve'].map((label) => <Stat key={label} label={label} value="" loading />)}
          </StatRow>
            <ChartsSkeleton />
          </>
        }
      >
        {() => data && t ? (
        <>
          <StatRow label="Summary">
            <Stat
              label="Waiting for a person now"
              value={t.waiting_for_person_now}
              hint={t.waiting_for_person_now ? 'The bot has stopped replying to them' : 'Nobody is waiting'}
              alert={t.waiting_for_person_now > 0}
            />
            <Stat
              label="Complaints"
              value={t.complaints}
              hint={t.requests_for_person ? `Plus ${t.requests_for_person} who asked for a person` : `${t.still_open} still open`}
            />
            <Stat
              label="Resolved"
              value={t.resolution_rate === null ? '–' : `${t.resolution_rate}%`}
              hint={t.resolved ? `${t.resolved_by_bot} by the bot, ${t.resolved_by_agent} by your team` : `${t.still_open} still open`}
            />
            <Stat
              label="Typical time to resolve"
              value={formatDuration(t.median_resolution_minutes)}
              hint={t.median_first_response_minutes !== null ? `First staff reply: ${formatDuration(t.median_first_response_minutes)}` : undefined}
            />
          </StatRow>

          {/* Nothing to chart: one line instead of three empty sections */}
          {quiet ? (
            <EmptyState icon={CheckCircle} title="No complaints in this period">
              When a customer complains or asks for a person, you see here what it was about and how fast it was solved.
            </EmptyState>
          ) : (<>
          {/* Needs-human queue */}
          <section>
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-line">
              <h2 className="font-semibold text-ink">Waiting for a person</h2>
              <ButtonLink href="/dashboard/inbox" size="sm">Open Inbox</ButtonLink>
            </div>
            {data.queue.length === 0 ? (
              <EmptyState icon={CheckCircle} title="Nobody is waiting" compact>Chats the bot can&apos;t handle show up here.</EmptyState>
            ) : (
              <ul className="divide-y divide-line border-b border-line">
                {data.queue.map((q) => (
                  <li key={q.ticket_id}>
                    <Link href={`/dashboard/inbox?conversation=${q.conversation_id}`} className="flex gap-4 py-3 hover:bg-subtle transition-colors items-start focus-visible:-outline-offset-2">
                      <span className="min-w-0 flex-1">
                        <span className="flex gap-2 items-center flex-wrap mb-1">
                          <span className="text-sm text-ink font-medium">{q.contact_name || `+${q.contact_phone}`}</span>
                          <Badge tone={SEVERITY_TONE[q.severity]}>{CATEGORY_LABELS[q.category] || q.category}</Badge>
                          {q.replied && <Badge tone="info">Replied</Badge>}
                        </span>
                        <span className="block text-sm text-muted">{q.summary}</span>
                      </span>
                      <span className={`text-sm whitespace-nowrap flex items-center gap-1 ${q.wait_minutes > 60 ? 'text-danger-ink font-medium' : 'text-muted'}`}>
                        <Clock className="w-4 h-4" /> <span className="sr-only">Waiting </span>{formatDuration(q.wait_minutes)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Trend */}
          <section>
            <div className="flex justify-between items-start gap-4 mb-3">
              <div>
                <h2 className="font-semibold text-ink mb-1">Tickets per day</h2>
                <div className="flex gap-4 text-sm text-ink">
                  <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm" style={{ background: SERIES.opened }} />Opened</span>
                  <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm" style={{ background: SERIES.resolved }} />Resolved</span>
                </div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setShowTable((v) => !v)}>
                {showTable ? 'Show chart' : 'Show table'}
              </Button>
            </div>
            {showTable ? (
              <div className="max-h-64 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="text-muted text-left">
                    <tr><th className="py-1">Day</th><th className="py-1 text-right">Opened</th><th className="py-1 text-right">Resolved</th></tr>
                  </thead>
                  <tbody className="text-ink">
                    {[...data.trend].reverse().map((d) => (
                      <tr key={d.date} className="border-t border-line">
                        <td className="py-1">{shortDate(d.date)}</td>
                        <td className="py-1 text-right">{d.opened}</td>
                        <td className="py-1 text-right">{d.resolved}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <TrendChart trend={data.trend} />
            )}
          </section>
          </>)}

          {!(quiet && !data.activity.customer_messages) && <div className={cn('grid grid-cols-1 gap-10 lg:gap-16', !quiet && 'lg:grid-cols-2')}>
            {/* Common issues */}
            {!quiet && <section>
              <h2 className="font-semibold text-ink mb-1">Common issues</h2>
              <p className="text-sm text-muted mb-4">Tickets by category, with what customers said most often</p>
              {data.common_issues.length === 0 ? (
                <p className="text-muted">No complaints in this period.</p>
              ) : (
                <div className="space-y-4">
                  {data.common_issues.map((issue) => (
                    <div key={issue.category}>
                      <div className="flex justify-between text-sm mb-1 gap-2">
                        <span className="text-ink font-medium">{CATEGORY_LABELS[issue.category] || issue.category}</span>
                        <span className="text-ink">
                          {issue.count} <span className="text-faint">({issue.share}%)</span>
                          {issue.open > 0 && <span className="text-faint">, {issue.open} open</span>}
                        </span>
                      </div>
                      <div className="h-2 bg-subtle rounded">
                        <div className="h-2 rounded-r" style={{ width: `${(issue.count / maxIssue) * 100}%`, background: BAR }} />
                      </div>
                      {issue.top_summaries.length > 0 && (
                        <ul className="mt-2 space-y-0.5">
                          {issue.top_summaries.map((s) => (
                            <li key={s.summary} className="text-[13px] text-muted">
                              “{s.summary}”{s.count > 1 && <span className="text-faint"> ×{s.count}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>}

            <section>
                <h2 className="font-semibold text-ink mb-1">Customer mood</h2>
                <p className="text-sm text-muted mb-4">
                  {plural(data.activity.customer_messages, 'customer message')} in {plural(data.activity.conversations, 'chat')}
                </p>
                <MoodBar mood={data.activity.mood} />
            </section>
          </div>}

          <p className="text-[13px] text-muted">
            {shortDate(data.range.from)} – {shortDate(data.range.to)}, updated every 30 seconds
            {data.truncated && <span className="text-warn-ink">. Too much data: counts may be incomplete, pick a shorter range</span>}
          </p>
        </>
        ) : null}
      </Reveal>
    </div>
  )
}
