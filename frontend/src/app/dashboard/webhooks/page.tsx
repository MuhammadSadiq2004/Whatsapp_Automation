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
import { CheckCircle, Copy, Plus, Webhook, XCircle } from '@/components/Icons'
import { Alert, Badge, Button, EmptyState, Field, Input, ErrorAlert, Reveal, Modal, PageHeader, cn } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { PanelsSkeleton, TableSkeleton } from '@/components/ui/skeletons'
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
        <label key={e} className={cn('flex gap-3 items-start p-3 rounded-lg border cursor-pointer transition-colors', selected.includes(e) ? 'border-brand bg-brand-soft' : 'border-line-strong hover:bg-subtle')}>
          <input
            type="checkbox"
            className="checkbox mt-0.5"
            checked={selected.includes(e)}
            onChange={() => onChange(selected.includes(e) ? selected.filter((x) => x !== e) : [...selected, e])}
          />
          <span>
            <span className="block text-sm font-medium text-ink">{EVENT_INFO[e]?.label || e}</span>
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
    // "busy" keeps Esc and outside clicks from closing it: the secret is shown only once
    <Modal
      open
      busy
      onClose={onClose}
      title="Your signing secret"
      description="Copy it now and store it in your system. It won't be shown again. If you lose it, make a new one."
      footer={<Button variant="primary" onClick={onClose}>I&apos;ve saved it</Button>}
    >
      <div className="space-y-4">
        <div className="flex gap-2 items-start">
          <code className="flex-1 bg-subtle ring-1 ring-inset ring-line rounded-lg px-3 py-2 text-ink text-sm break-all">{secret}</code>
          <Button icon={Copy} onClick={() => navigator.clipboard.writeText(secret).then(() => setCopied(true)).catch(() => {})}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
        <details className="text-sm text-ink">
          <summary className="cursor-pointer text-muted hover:text-ink">How to check our signature</summary>
          <pre className="mt-2 bg-subtle rounded-lg p-3 text-xs text-ink overflow-x-auto">{VERIFY_SNIPPET}</pre>
        </details>
      </div>
    </Modal>
  )
}

function Deliveries({ userUuid, endpointId }: { userUuid: string; endpointId: string }) {
  const [rows, setRows] = useState<WebhookDelivery[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [error, setError] = useState<Problem | null>(null)

  const load = useCallback((): Promise<void> =>
    listDeliveries(userUuid, endpointId).then((r) => { setRows(r.data); setError(null) }).catch((err) => setError(problem(err, 'Couldn’t load the deliveries', load)))
  , [userUuid, endpointId])

  useEffect(() => {
    load()
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer)
  }, [load])

  if (error) return <ErrorAlert problem={error} onDismiss={load} />
  if (!rows) return <Reveal loading skeleton={<TableSkeleton rows={2} />}>{() => null}</Reveal>
  if (!rows.length) return <p className="text-xs text-muted">Nothing sent yet. Use “Send test”.</p>

  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="text-muted text-left">
          <tr>
            <th className="py-1 pr-3 font-medium">Event</th>
            <th className="py-1 pr-3 font-medium">Result</th>
            <th className="py-1 pr-3 font-medium">Response</th>
            <th className="py-1 pr-3 font-medium">Tries</th>
            <th className="py-1 pr-3 font-medium">When</th>
            <th><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody className="text-ink">
          {rows.map((d) => (
            <Fragment key={d.id}>
              <tr className="border-t border-line hover:bg-subtle">
                <td className="py-1.5 pr-3 font-mono">
                  <button aria-expanded={open === d.id} title="Show what was sent" className="underline decoration-line-strong underline-offset-2 hover:decoration-ink" onClick={() => setOpen(open === d.id ? null : d.id)}>{d.event}</button>
                </td>
                <td className="py-1.5 pr-3 whitespace-nowrap">
                  {d.status === 'succeeded' && <span className="text-ok-ink flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Delivered</span>}
                  {d.status === 'failed' && <span className="text-danger-ink flex items-center gap-1"><XCircle className="w-3 h-3" /> Failed</span>}
                  {(d.status === 'pending' || d.status === 'delivering') && (
                    <span className="text-warn-ink">{d.attempts ? `Retry ${new Date(d.next_attempt_at).toLocaleTimeString()}` : 'Sending'}</span>
                  )}
                </td>
                <td className="py-1.5 pr-3 text-muted max-w-[220px] truncate">{d.response_code ? `HTTP ${d.response_code}` : d.error || 'No answer yet'}</td>
                <td className="py-1.5 pr-3">{d.attempts}</td>
                <td className="py-1.5 pr-3 text-muted whitespace-nowrap">{timeAgo(d.created_at)}</td>
                <td className="py-1.5 text-right">
                  {d.status === 'failed' && (
                    <button
                      onClick={() => {
                        retryDelivery(userUuid, d.id).then(load).catch((err) => setError(problem(err, 'Couldn’t send it again')))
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
                    <pre className="bg-subtle rounded-lg p-2 text-xs text-ink overflow-x-auto max-h-60">{JSON.stringify(d.payload, null, 2)}</pre>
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
    <li className="py-6 space-y-4">
      <div className="flex justify-between items-start gap-3">
        <div className="min-w-0">
          <h2 className="text-ink font-mono text-sm break-all">{endpoint.url}</h2>
          {endpoint.description && <p className="text-sm text-muted">{endpoint.description}</p>}
          <p className="text-xs text-muted mt-1">
            Last delivered {timeAgo(endpoint.last_success_at)}
            {endpoint.consecutive_failures > 0 && <span className="text-warn-ink">, {endpoint.consecutive_failures} failed attempt{endpoint.consecutive_failures === 1 ? '' : 's'} in a row</span>}
          </p>
        </div>
        <Badge tone={endpoint.active ? 'ok' : 'danger'} dot>{endpoint.active ? 'On' : 'Off'}</Badge>
      </div>

      {!endpoint.active && endpoint.disabled_reason && <p className="text-sm text-danger-ink">{endpoint.disabled_reason}</p>}

      {editing ? (
        <div className="space-y-3">
          <EventPicker events={events} selected={editEvents} onChange={setEditEvents} />
          <div className="flex gap-2 justify-end">
            <Button size="sm" onClick={() => { setEditing(false); setEditEvents(endpoint.events) }}>Cancel</Button>
            <Button
              size="sm"
              variant="primary"
              disabled={busy || !editEvents.length}
              onClick={() => run(async () => { await updateWebhook(userUuid, endpoint.id, { events: editEvents }); setEditing(false) })}
            >
              Save events
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-1.5 flex-wrap">
          {endpoint.events.map((e) => (
            <span key={e} title={e}><Badge>{EVENT_INFO[e]?.label || e}</Badge></span>
          ))}
        </div>
      )}

      {message && <Alert tone={message.ok ? 'ok' : 'danger'} onDismiss={() => setMessage(null)}>{message.text}</Alert>}

      <div className="flex gap-2 flex-wrap items-center text-sm">
        <Button size="sm" loading={busy} onClick={sendTest}>Send test</Button>
        {!editing && <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>Edit events</Button>}
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => run(() => updateWebhook(userUuid, endpoint.id, { active: !endpoint.active }))}
        >
          {endpoint.active ? 'Turn off' : 'Turn on'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={async () => {
            if (!(await confirm({ title: 'Make a new signing secret?', description: 'The old one stops working immediately, so update your system right away.', confirmLabel: 'Make new secret', danger: true }))) return
            run(async () => onSecret((await rotateWebhookSecret(userUuid, endpoint.id)).data.secret || ''))
          }}
        >
          New secret
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={async () => {
            if (!(await confirm({ title: 'Delete this webhook?', description: `${endpoint.url} and its delivery history will be deleted.`, confirmLabel: 'Delete webhook', danger: true }))) return
            run(() => deleteWebhook(userUuid, endpoint.id))
          }}
        >
          Delete
        </Button>
        <Button size="sm" variant="ghost" className="ml-auto" aria-expanded={showLog} onClick={() => setShowLog(!showLog)}>
          {showLog ? 'Hide deliveries' : 'Recent deliveries'}
        </Button>
      </div>

      {showLog && <Deliveries userUuid={userUuid} endpointId={endpoint.id} />}
    </li>
  )
}

export default function WebhooksPage() {
  const [userUuid] = useState(() => getUserEmail())
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>([])
  const [events, setEvents] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Problem | null>(null)
  const [addError, setAddError] = useState<Problem | null>(null)
  const [adding, setAdding] = useState(false)
  const [url, setUrl] = useState('')
  const [description, setDescription] = useState('')
  const [selected, setSelected] = useState<string[]>(['order.created', 'ticket.escalated'])
  const [saving, setSaving] = useState(false)
  const [secret, setSecret] = useState<string | null>(null)

  const load = useCallback(async (): Promise<void> => {
    if (!userUuid) return
    try {
      const r = await listWebhooks(userUuid)
      setEndpoints(r.data)
      setEvents(r.events)
      setLoading(false)
      setError(null)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t load your webhooks', load))
    }
  }, [userUuid])

  useEffect(() => {
    load()
  }, [load])

  const add = async () => {
    setSaving(true)
    setAddError(null)
    try {
      const created = (await createWebhook(userUuid, { url: url.trim(), events: selected, description: description.trim() || undefined })).data
      setSecret(created.secret || null)
      setAdding(false)
      setUrl('')
      setDescription('')
      await load()
    } catch (err: any) {
      setAddError(problem(err, 'Couldn’t add this URL'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Webhooks"
        description="Send events to your own systems (CRM, helpdesk, Zapier, Make). We POST JSON to your URL, signed so you can check it came from us."
        actions={endpoints.length > 0 && endpoints.length < 10 && <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>Add URL</Button>}
      />

      {error && <ErrorAlert problem={error} />}

      <Modal
        open={adding}
        size="lg"
        busy={saving}
        onClose={() => { setAdding(false); setAddError(null) }}
        title="Add a webhook URL"
        footer={
          <>
            <Button disabled={saving} onClick={() => { setAdding(false); setAddError(null) }}>Cancel</Button>
            <Button variant="primary" loading={saving} disabled={!url.trim() || !selected.length} onClick={add}>Add URL</Button>
          </>
        }
      >
        <div className="space-y-4">
          {addError && <ErrorAlert problem={addError} />}
          <Field label="URL" htmlFor="wh-url">
            <Input id="wh-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://your-system.com/webhooks/whatsapp" className="font-mono" />
          </Field>
          <Field label="Note" optional htmlFor="wh-note">
            <Input id="wh-note" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. HubSpot" />
          </Field>
          <fieldset>
            <legend className="text-sm font-medium text-ink mb-1.5">Events to send</legend>
            <EventPicker events={events} selected={selected} onChange={setSelected} />
          </fieldset>
        </div>
      </Modal>

      <Reveal loading={loading} failed={!!error} skeleton={<PanelsSkeleton />}>
        {() => endpoints.length === 0 ? (
        <EmptyState icon={Webhook} title="No webhook URLs yet" action={<Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>Add URL</Button>}>
          Get new orders, complaints and unsubscribes in your other tools as they happen.
        </EmptyState>
      ) : (
        <ul className="border-y border-line divide-y divide-line">
          {endpoints.map((e) => (
            <EndpointCard key={e.id} endpoint={e} events={events} userUuid={userUuid} onChanged={load} onSecret={setSecret} />
          ))}
        </ul>
      )}
      </Reveal>

      <section className="text-sm text-muted space-y-1.5 max-w-3xl">
        <h2 className="text-ink font-semibold">How delivery works</h2>
        <p>Your URL must answer with a 2xx status within 10 seconds. Redirects are not followed.</p>
        <p>If it fails we try again after 1 min, 5 min, 30 min, 2 h and 12 h. A URL that keeps failing for over a day is switched off; turn it back on here.</p>
        <p>An event may arrive more than once (for example after a retry): use its <code>id</code> to skip duplicates.</p>
        <p>Headers: <code>X-Signature</code> (sha256 HMAC of the body with your secret), <code>X-Event</code>, <code>X-Delivery-Id</code>, <code>X-Timestamp</code>.</p>
      </section>

      {secret && <SecretBox secret={secret} onClose={() => setSecret(null)} />}
    </div>
  )
}
