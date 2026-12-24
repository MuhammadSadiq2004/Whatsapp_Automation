'use client'

import { Fragment, useCallback, useEffect, useState } from 'react'
import { getUserEmail } from '@/lib/auth'
import {
  listWebhooks,
  createWebhook,
  updateWebhook,
  deleteWebhook,
  rotateWebhookSecret,
  testWebhook,
  listDeliveries,
  retryDelivery,
  type WebhookDelivery,
  type WebhookEndpoint,
} from '@/lib/webhookApi'
import { CheckCircle, Copy, Loader, Plus, X, XCircle, Zap } from '@/components/Icons'
import { useConfirm } from '@/components/ui/feedback'

const EVENT_INFO: Record<string, { label: string; description: string }> = {
  'message.received': { label: 'Message received', description: 'A customer sent a WhatsApp message' },
  'order.created': { label: 'Order created', description: 'A customer confirmed an order with the bot' },
  'order.status_changed': { label: 'Order status changed', description: 'You changed an order’s status' },
  'ticket.created': { label: 'Complaint opened', description: 'A complaint or request for a person was recorded' },
  'ticket.escalated': { label: 'Needs a person', description: 'A chat was handed to your team' },
  'ticket.resolved': { label: 'Complaint resolved', description: 'Resolved by your team or by the bot' },
  'contact.opted_out': { label: 'Customer unsubscribed', description: 'Replied STOP or was unsubscribed' },
  'contact.opted_in': { label: 'Customer subscribed', description: 'Replied START or was marked as agreed' },
  'campaign.completed': { label: 'Campaign finished', description: 'All messages of a campaign were sent' },
}

const VERIFY_SNIPPET = `// Node.js (Express): check that a request really came from us
const crypto = require('crypto');

app.post('/webhooks/whatsapp', express.raw({ type: 'application/json' }), (req, res) => {
  const expected = 'sha256=' + crypto
    .createHmac('sha256', process.env.WHATSAPP_AUTOMATION_SECRET)
    .update(req.body) // the raw bytes, before JSON parsing
    .digest('hex');
  const given = req.get('X-Signature') || '';
  if (given.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return res.status(401).end();
  }
  const event = JSON.parse(req.body);
  // event.id is the same if we send it again: skip ids you've already handled
  res.status(200).end(); // answer within 10 seconds, then do the work
});`

function timeAgo(iso: string | null) {
  if (!iso) return 'never'
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`
  return `${Math.round(minutes / 1440)} days ago`
}

function EventPicker({ events, selected, onChange }: { events: string[]; selected: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
      {events.map((e) => (
        <label key={e} className={`flex gap-3 items-start p-3 rounded-lg border cursor-pointer transition-colors ${
          selected.includes(e) ? 'border-brand bg-brand-soft' : 'border-line hover:border-line-strong'
        }`}>
          <input
            type="checkbox"
            className="mt-1"
            checked={selected.includes(e)}
            onChange={() => onChange(selected.includes(e) ? selected.filter((x) => x !== e) : [...selected, e])}
          />
          <span>
            <span className="block text-sm text-ink">{EVENT_INFO[e]?.label || e}</span>
            <span className="block text-xs text-muted">{EVENT_INFO[e]?.description} · <code>{e}</code></span>
          </span>
        </label>
      ))}
    </div>
  )
}

function SecretBox({ secret, onClose }: { secret: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
      <div className="card w-full max-w-xl p-6 space-y-4">
        <h2 className="text-xl font-bold text-ink">Your signing secret</h2>
        <p className="text-sm text-ink">
          Copy it now and store it in your system. <span className="text-warn-ink">It won&apos;t be shown again</span>; if you lose it, generate a new one.
        </p>
        <div className="flex gap-2">
          <code className="flex-1 bg-subtle rounded-lg px-3 py-2 text-ok-ink text-sm break-all">{secret}</code>
          <button
            onClick={() => {
              navigator.clipboard.writeText(secret).then(() => setCopied(true)).catch(() => {})
            }}
            className="px-3 rounded-lg bg-subtle text-ink hover:bg-line-strong flex items-center gap-1 text-sm"
          >
            <Copy className="w-4 h-4" /> {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <details className="text-sm text-ink">
          <summary className="cursor-pointer text-muted hover:text-ink">How to check our signature</summary>
          <pre className="mt-2 bg-subtle rounded-lg p-3 text-xs text-ink overflow-x-auto">{VERIFY_SNIPPET}</pre>
        </details>
        <div className="flex justify-end">
          <button onClick={onClose} className="px-5 py-2 bg-brand text-white rounded-lg font-semibold">I&apos;ve saved it</button>
        </div>
      </div>
    </div>
  )
}

function Deliveries({ userUuid, endpointId }: { userUuid: string; endpointId: string }) {
  const [rows, setRows] = useState<WebhookDelivery[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    listDeliveries(userUuid, endpointId).then((r) => setRows(r.data)).catch((err) => setError(err.message))
  }, [userUuid, endpointId])

  useEffect(() => {
    load()
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer)
  }, [load])

  if (error) return <p className="text-xs text-danger-ink">{error}</p>
  if (!rows) return <p className="text-xs text-muted">Loading…</p>
  if (!rows.length) return <p className="text-xs text-muted">Nothing sent yet. Use “Send test”.</p>

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="text-muted text-left">
          <tr>
            <th className="py-1 pr-3 font-medium">Event</th>
            <th className="py-1 pr-3 font-medium">Result</th>
            <th className="py-1 pr-3 font-medium">Response</th>
            <th className="py-1 pr-3 font-medium">Tries</th>
            <th className="py-1 pr-3 font-medium">When</th>
            <th />
          </tr>
        </thead>
        <tbody className="text-ink">
          {rows.map((d) => (
            <Fragment key={d.id}>
              <tr className="border-t border-line cursor-pointer hover:bg-line" onClick={() => setOpen(open === d.id ? null : d.id)}>
                <td className="py-1.5 pr-3 font-mono">{d.event}</td>
                <td className="py-1.5 pr-3 whitespace-nowrap">
                  {d.status === 'succeeded' && <span className="text-ok-ink flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Delivered</span>}
                  {d.status === 'failed' && <span className="text-danger-ink flex items-center gap-1"><XCircle className="w-3 h-3" /> Failed</span>}
                  {(d.status === 'pending' || d.status === 'delivering') && (
                    <span className="text-warn-ink">{d.attempts ? `Retry ${new Date(d.next_attempt_at).toLocaleTimeString()}` : 'Sending'}</span>
                  )}
                </td>
                <td className="py-1.5 pr-3 text-muted max-w-[220px] truncate">{d.response_code ? `HTTP ${d.response_code}` : d.error || '—'}</td>
                <td className="py-1.5 pr-3">{d.attempts}</td>
                <td className="py-1.5 pr-3 text-muted whitespace-nowrap">{timeAgo(d.created_at)}</td>
                <td className="py-1.5 text-right">
                  {d.status === 'failed' && (
                    <button
                      onClick={(ev) => {
                        ev.stopPropagation()
                        retryDelivery(userUuid, d.id).then(load).catch((err) => setError(err.message))
                      }}
                      className="text-muted hover:text-ink underline"
                    >
                      Send again
                    </button>
                  )}
                </td>
              </tr>
              {open === d.id && (
                <tr>
                  <td colSpan={6} className="pb-3">
                    {d.error && <p className="text-danger-ink mb-1">{d.error}</p>}
                    {d.response_body && <p className="text-muted mb-1">Your server answered: {d.response_body}</p>}
                    <pre className="bg-subtle rounded-lg p-2 text-[11px] text-ink overflow-x-auto max-h-60">{JSON.stringify(d.payload, null, 2)}</pre>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function EndpointCard({ endpoint, events, userUuid, onChanged, onSecret }: {
  endpoint: WebhookEndpoint
  events: string[]
  userUuid: string
  onChanged: () => void
  onSecret: (s: string) => void
}) {
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [editing, setEditing] = useState(false)
  const [editEvents, setEditEvents] = useState(endpoint.events)
  const [showLog, setShowLog] = useState(false)

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setMessage(null)
    try {
      await fn()
      onChanged()
    } catch (err: any) {
      setMessage({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  const sendTest = () =>
    run(async () => {
      const d = (await testWebhook(userUuid, endpoint.id)).data
      setMessage(d.status === 'succeeded'
        ? { ok: true, text: `Test delivered: your server answered HTTP ${d.response_code} in ${d.duration_ms} ms.` }
        : { ok: false, text: `Test failed: ${d.response_code ? `HTTP ${d.response_code}` : d.error}` })
      setShowLog(true)
    })

  return (
    <div className={`bg-surface rounded-xl p-5 border space-y-4 ${endpoint.active ? 'border-line' : 'border-danger/30'}`}>
      <div className="flex justify-between items-start gap-3">
        <div className="min-w-0">
          <p className="text-ink font-mono text-sm break-all">{endpoint.url}</p>
          {endpoint.description && <p className="text-sm text-muted">{endpoint.description}</p>}
          <p className="text-xs text-faint mt-1">
            Last delivered {timeAgo(endpoint.last_success_at)}
            {endpoint.consecutive_failures > 0 && <span className="text-warn-ink"> · {endpoint.consecutive_failures} failed attempt{endpoint.consecutive_failures === 1 ? '' : 's'} in a row</span>}
          </p>
        </div>
        <span className={`px-2 py-0.5 rounded text-xs whitespace-nowrap ${endpoint.active ? 'bg-ok-soft text-ok-ink' : 'bg-danger-soft text-danger-ink'}`}>
          {endpoint.active ? 'On' : 'Off'}
        </span>
      </div>

      {!endpoint.active && endpoint.disabled_reason && <p className="text-sm text-danger-ink">{endpoint.disabled_reason}</p>}

      {editing ? (
        <div className="space-y-3">
          <EventPicker events={events} selected={editEvents} onChange={setEditEvents} />
          <div className="flex gap-2 justify-end">
            <button onClick={() => { setEditing(false); setEditEvents(endpoint.events) }} className="px-3 py-1.5 text-sm text-muted hover:text-ink">Cancel</button>
            <button
              disabled={busy || !editEvents.length}
              onClick={() => run(async () => { await updateWebhook(userUuid, endpoint.id, { events: editEvents }); setEditing(false) })}
              className="px-3 py-1.5 text-sm rounded-lg bg-brand text-white disabled:opacity-50"
            >
              Save events
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-1.5 flex-wrap">
          {endpoint.events.map((e) => (
            <span key={e} className="px-2 py-0.5 rounded bg-subtle text-xs text-ink" title={e}>{EVENT_INFO[e]?.label || e}</span>
          ))}
        </div>
      )}

      {message && <p className={`text-sm ${message.ok ? 'text-ok-ink' : 'text-danger-ink'}`}>{message.text}</p>}

      <div className="flex gap-2 flex-wrap items-center text-sm">
        <button disabled={busy} onClick={sendTest} className="px-3 py-1.5 rounded-lg bg-subtle text-ink hover:bg-line-strong disabled:opacity-50">
          {busy ? 'Working…' : 'Send test'}
        </button>
        {!editing && <button onClick={() => setEditing(true)} className="px-3 py-1.5 rounded-lg text-ink hover:text-ink">Edit events</button>}
        <button
          disabled={busy}
          onClick={() => run(() => updateWebhook(userUuid, endpoint.id, { active: !endpoint.active }))}
          className="px-3 py-1.5 rounded-lg text-ink hover:text-ink disabled:opacity-50"
        >
          {endpoint.active ? 'Turn off' : 'Turn on'}
        </button>
        <button
          disabled={busy}
          onClick={async () => {
            if (!(await confirm({ title: 'Make a new signing secret?', description: 'The old one stops working immediately, so update your system right away.', confirmLabel: 'Make new secret', danger: true }))) return
            run(async () => onSecret((await rotateWebhookSecret(userUuid, endpoint.id)).data.secret || ''))
          }}
          className="px-3 py-1.5 rounded-lg text-ink hover:text-ink disabled:opacity-50"
        >
          New secret
        </button>
        <button
          disabled={busy}
          onClick={async () => {
            if (!(await confirm({ title: 'Delete this webhook?', description: `${endpoint.url} and its delivery history will be deleted.`, confirmLabel: 'Delete webhook', danger: true }))) return
            run(() => deleteWebhook(userUuid, endpoint.id))
          }}
          className="px-3 py-1.5 rounded-lg text-muted hover:text-danger-ink disabled:opacity-50"
        >
          Delete
        </button>
        <button onClick={() => setShowLog(!showLog)} className="ml-auto text-xs text-muted hover:text-ink underline">
          {showLog ? 'Hide deliveries' : 'Recent deliveries'}
        </button>
      </div>

      {showLog && <Deliveries userUuid={userUuid} endpointId={endpoint.id} />}
    </div>
  )
}

export default function WebhooksPage() {
  const [userUuid] = useState(() => getUserEmail())
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>([])
  const [events, setEvents] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [url, setUrl] = useState('')
  const [description, setDescription] = useState('')
  const [selected, setSelected] = useState<string[]>(['order.created', 'ticket.escalated'])
  const [saving, setSaving] = useState(false)
  const [secret, setSecret] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!userUuid) return
    try {
      const r = await listWebhooks(userUuid)
      setEndpoints(r.data)
      setEvents(r.events)
      setError(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [userUuid])

  useEffect(() => {
    load()
  }, [load])

  const add = async () => {
    setSaving(true)
    setError(null)
    try {
      const created = (await createWebhook(userUuid, { url: url.trim(), events: selected, description: description.trim() || undefined })).data
      setSecret(created.secret || null)
      setAdding(false)
      setUrl('')
      setDescription('')
      await load()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink mb-1">Webhooks</h1>
          <p className="text-muted max-w-2xl">
            Send events to your own systems (CRM, helpdesk, Zapier, Make…). We POST JSON to your URL, signed so you can check it came from us.
          </p>
        </div>
        {!adding && endpoints.length < 10 && (
          <button
            onClick={() => setAdding(true)}
            className="px-6 py-3 bg-brand hover:bg-brand-strong text-white rounded-lg font-semibold flex items-center gap-2"
          >
            <Plus className="w-5 h-5" /> Add URL
          </button>
        )}
      </div>

      {error && (
        <div className="bg-danger-soft border border-danger/30 rounded-lg p-4 flex justify-between gap-4">
          <p className="text-danger-ink text-sm">{error}</p>
          <button onClick={() => setError(null)} className="text-danger-ink text-sm hover:text-ink">Dismiss</button>
        </div>
      )}

      {adding && (
        <div className="bg-surface rounded-xl p-5 border border-brand space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold text-ink">New webhook URL</h2>
            <button onClick={() => setAdding(false)} className="text-muted hover:text-ink"><X className="w-5 h-5" /></button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-system.com/webhooks/whatsapp"
              className="px-3 py-2 bg-surface border border-line rounded-lg text-ink placeholder-faint focus:outline-none focus:border-brand font-mono text-sm"
            />
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Note, e.g. HubSpot (optional)"
              className="px-3 py-2 bg-surface border border-line rounded-lg text-ink placeholder-faint focus:outline-none focus:border-brand"
            />
          </div>
          <EventPicker events={events} selected={selected} onChange={setSelected} />
          <div className="flex justify-end">
            <button
              disabled={saving || !url.trim() || !selected.length}
              onClick={add}
              className="px-6 py-2 bg-brand hover:bg-brand-strong text-white rounded-lg font-semibold disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Add'}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="text-muted flex items-center gap-2"><Loader className="w-4 h-4 animate-spin" /> Loading...</div>
      ) : endpoints.length === 0 && !adding ? (
        <div className="bg-surface rounded-xl p-10 border border-line text-center text-muted space-y-2">
          <Zap className="w-10 h-10 mx-auto" />
          <p>No webhook URLs yet.</p>
          <p className="text-sm">Add one to get new orders, complaints and opt-outs in your other tools as they happen.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {endpoints.map((e) => (
            <EndpointCard key={e.id} endpoint={e} events={events} userUuid={userUuid} onChanged={load} onSecret={setSecret} />
          ))}
        </div>
      )}

      <div className="bg-surface rounded-xl p-5 border border-line text-sm text-muted space-y-1">
        <p className="text-ink font-medium">How delivery works</p>
        <p>Your URL must answer with a 2xx status within 10 seconds. Redirects are not followed.</p>
        <p>If it fails we try again after 1 min, 5 min, 30 min, 2 h and 12 h. A URL that keeps failing for over a day is switched off; turn it back on here.</p>
        <p>An event may arrive more than once (for example after a retry): use its <code>id</code> to skip duplicates.</p>
        <p>Headers: <code>X-Signature</code> (sha256 HMAC of the body with your secret), <code>X-Event</code>, <code>X-Delivery-Id</code>, <code>X-Timestamp</code>.</p>
      </div>

      {secret && <SecretBox secret={secret} onClose={() => setSecret(null)} />}
    </div>
  )
}
