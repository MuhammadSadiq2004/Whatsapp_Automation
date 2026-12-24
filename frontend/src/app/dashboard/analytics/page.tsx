'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { getUserEmail } from '@/lib/auth'
import { getSupportAnalytics, type SupportAnalytics } from '@/lib/analyticsApi'
import { Info, CheckCircle, Clock, Loader, MessageCircle, RefreshCw, User } from '@/components/Icons'

// Chart colors: validated for the dark dashboard surface (#1f2937)
const SERIES = { opened: '#338ced', resolved: '#e76624' }
const MOOD = { positive: '#338ced', neutral: '#6b7280', negative: '#eb6263' }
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

const SEVERITY_STYLES: Record<string, string> = {
  high: 'bg-danger-soft text-danger-ink',
  medium: 'bg-warn-soft text-warn-ink',
  low: 'bg-line-strong text-ink',
}

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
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
  if (minutes === null) return '—'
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

function Tile({ label, value, detail, tone }: { label: string; value: string; detail?: string; tone?: 'alert' }) {
  return (
    <div className={`bg-surface rounded-xl p-5 border ${tone === 'alert' ? 'border-danger/30' : 'border-line'}`}>
      <p className="text-sm text-muted mb-2">{label}</p>
      <p className="text-3xl font-bold text-ink">{value}</p>
      {detail && <p className="text-xs text-muted mt-2">{detail}</p>}
    </div>
  )
}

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
            <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="#374151" strokeWidth={1} />
            <text x={pad.left - 6} y={y(t) + 4} textAnchor="end" fontSize={12} fill="#9ca3af">{t}</text>
          </g>
        ))}
        {trend.map((d, i) => {
          const x0 = pad.left + i * slot + (slot - (barW * 2 + 2)) / 2
          return (
            <g key={d.date}>
              {hover === i && <rect x={pad.left + i * slot} y={pad.top} width={slot} height={plotH} fill="#ffffff" opacity={0.05} />}
              {bar(x0, d.opened, SERIES.opened)}
              {bar(x0 + barW + 2, d.resolved, SERIES.resolved)}
              {i % labelEvery === 0 && (
                <text x={pad.left + i * slot + slot / 2} y={height - 8} textAnchor="middle" fontSize={12} fill="#9ca3af">{shortDate(d.date)}</text>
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
          className="absolute top-0 pointer-events-none bg-subtle border border-line-strong rounded-lg px-3 py-2 text-xs shadow-lg"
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
  if (!total) return <p className="text-sm text-muted">No customer messages in this period.</p>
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
  const [error, setError] = useState<string | null>(null)
  const [showTable, setShowTable] = useState(false)

  const load = useCallback(async () => {
    if (!userUuid) return
    try {
      const { from, to } = rangeFor(days)
      setData(await getSupportAnalytics(userUuid, from, to))
      setError(null)
    } catch (err: any) {
      setError(err.message)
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
  const maxIssue = Math.max(1, ...(data?.common_issues.map((i) => i.count) || [1]))

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink mb-1">Support Analytics</h1>
          <p className="text-muted">Complaints, resolution, and what customers need help with</p>
        </div>
        <div className="flex items-center gap-2">
          {RANGES.map((r) => (
            <button
              key={r.days}
              onClick={() => setDays(r.days)}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                days === r.days ? 'bg-brand text-white' : 'bg-surface text-ink hover:bg-line'
              }`}
            >
              Last {r.label}
            </button>
          ))}
          <button onClick={() => load()} className="p-2 rounded-lg bg-surface text-ink hover:bg-line" title="Refresh">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && <div className="bg-danger-soft border border-danger/30 rounded-lg p-4 text-danger-ink text-sm">{error}</div>}

      {loading && !data ? (
        <div className="text-muted flex items-center gap-2"><Loader className="w-4 h-4 animate-spin" /> Loading...</div>
      ) : data && t ? (
        <>
          {/* Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <Tile
              label="Complaints"
              value={String(t.complaints)}
              detail={t.requests_for_person ? `+ ${t.requests_for_person} asked for a person` : undefined}
            />
            <Tile
              label="Resolved"
              value={String(t.resolved)}
              detail={t.resolved ? `${t.resolved_by_bot} by the bot · ${t.resolved_by_agent} by your team` : undefined}
            />
            <Tile
              label="Resolution rate"
              value={t.resolution_rate === null ? '—' : `${t.resolution_rate}%`}
              detail={`${t.still_open} still open`}
            />
            <Tile
              label="Waiting for a person now"
              value={String(t.waiting_for_person_now)}
              detail={t.escalation_rate === null ? undefined : `${t.escalation_rate}% of tickets in this period needed a person`}
              tone={t.waiting_for_person_now > 0 ? 'alert' : undefined}
            />
            <Tile
              label="Median time to resolve"
              value={formatDuration(t.median_resolution_minutes)}
              detail={t.median_first_response_minutes !== null ? `First staff reply: ${formatDuration(t.median_first_response_minutes)}` : undefined}
            />
          </div>

          {/* Needs-human queue */}
          <div className="card">
            <div className="p-5 border-b border-line flex justify-between items-center">
              <h2 className="text-xl font-bold text-ink flex items-center gap-2">
                <User className="w-5 h-5" /> Waiting for a person
              </h2>
              <Link href="/dashboard/inbox" className="text-sm text-brand-ink hover:underline">Open Inbox →</Link>
            </div>
            {data.queue.length === 0 ? (
              <p className="p-5 text-muted">Nobody is waiting. 🎉</p>
            ) : (
              <div className="divide-y divide-line">
                {data.queue.map((q) => (
                  <Link
                    key={q.ticket_id}
                    href={`/dashboard/inbox?conversation=${q.conversation_id}`}
                    className="flex gap-4 p-4 hover:bg-line transition-colors items-start"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex gap-2 items-center flex-wrap mb-1">
                        <span className="text-ink font-medium">{q.contact_name || `+${q.contact_phone}`}</span>
                        <span className={`px-2 py-0.5 rounded text-xs ${SEVERITY_STYLES[q.severity]}`}>{CATEGORY_LABELS[q.category] || q.category}</span>
                        {q.replied && <span className="px-2 py-0.5 rounded text-xs bg-info-soft text-info-ink">Replied</span>}
                      </div>
                      <p className="text-sm text-ink truncate">{q.summary}</p>
                      {q.escalation_reason && <p className="text-xs text-faint mt-1">{q.escalation_reason}</p>}
                    </div>
                    <span className={`text-sm whitespace-nowrap flex items-center gap-1 ${q.wait_minutes > 60 ? 'text-danger-ink' : 'text-muted'}`}>
                      <Clock className="w-4 h-4" /> {formatDuration(q.wait_minutes)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Trend */}
          <div className="bg-surface rounded-xl p-5 border border-line">
            <div className="flex justify-between items-start gap-4 mb-3">
              <div>
                <h2 className="text-xl font-bold text-ink mb-1">Per day</h2>
                <div className="flex gap-4 text-sm text-ink">
                  <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm" style={{ background: SERIES.opened }} />Opened</span>
                  <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm" style={{ background: SERIES.resolved }} />Resolved</span>
                </div>
              </div>
              <button onClick={() => setShowTable((v) => !v)} className="text-xs text-muted hover:text-ink underline">
                {showTable ? 'Show chart' : 'Show table'}
              </button>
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
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Common issues */}
            <div className="bg-surface rounded-xl p-5 border border-line">
              <h2 className="text-xl font-bold text-ink mb-1">Common issues</h2>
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
                          {issue.open > 0 && <span className="text-faint"> · {issue.open} open</span>}
                        </span>
                      </div>
                      <div className="h-2 bg-subtle rounded">
                        <div className="h-2 rounded-r" style={{ width: `${(issue.count / maxIssue) * 100}%`, background: BAR }} />
                      </div>
                      {issue.top_summaries.length > 0 && (
                        <ul className="mt-2 space-y-0.5">
                          {issue.top_summaries.map((s) => (
                            <li key={s.summary} className="text-xs text-muted truncate">
                              “{s.summary}”{s.count > 1 && <span className="text-faint"> ×{s.count}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-6">
              {/* Mood */}
              <div className="bg-surface rounded-xl p-5 border border-line">
                <h2 className="text-xl font-bold text-ink mb-1 flex items-center gap-2"><MessageCircle className="w-5 h-5" /> Customer mood</h2>
                <p className="text-sm text-muted mb-4">
                  {data.activity.customer_messages} customer messages in {data.activity.conversations} {data.activity.conversations === 1 ? 'chat' : 'chats'}
                </p>
                <MoodBar mood={data.activity.mood} />
              </div>
            </div>
          </div>

          <p className="text-xs text-faint flex items-center gap-2">
            <CheckCircle className="w-3 h-3" />
            {shortDate(data.range.from)} – {shortDate(data.range.to)} · updates every 30 seconds
            {data.truncated && <span className="text-warn-ink flex items-center gap-1"><Info className="w-3 h-3" /> Too much data: counts may be incomplete, pick a shorter range</span>}
          </p>
        </>
      ) : null}
    </div>
  )
}
