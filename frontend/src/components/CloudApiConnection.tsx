'use client'

import { useEffect, useState } from 'react'
import {
  getCloudAccount,
  saveCloudAccount,
  deleteCloudAccount,
  type CloudAccount,
  type CloudSetupStatus,
} from '@/lib/whatsappApi'
import { CheckCircle, ChevronDown, Copy, ExternalLink, Shield } from './Icons'
import { Alert, Badge, Button, Card, Field, Input, Skeleton, cn } from './ui'
import { useConfirm, useToast } from './ui/feedback'

interface CloudApiConnectionProps {
  userUuid: string
}

const BACKEND_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/api\/?$/, '')

function CopyText({ value, label }: { value: string; label: string }) {
  const toast = useToast()
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard?.writeText(value).then(() => toast.success(`${label} copied`))}
      className="group inline-flex items-center gap-1.5 font-mono text-[12.5px] text-ink bg-surface ring-1 ring-line rounded-md px-2 py-1 hover:ring-line-strong max-w-full"
      title={`Copy ${label.toLowerCase()}`}
    >
      <span className="truncate">{value}</span>
      <Copy className="w-3.5 h-3.5 text-faint group-hover:text-muted shrink-0" />
    </button>
  )
}

/**
 * Connect the brand's WhatsApp number through Meta's official Cloud API:
 * paste the phone number ID and access token from Meta's "API Setup" page.
 */
export default function CloudApiConnection({ userUuid }: CloudApiConnectionProps) {
  const toast = useToast()
  const confirm = useConfirm()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [account, setAccount] = useState<CloudAccount | null>(null)
  const [setup, setSetup] = useState<CloudSetupStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [form, setForm] = useState({ phone_number_id: '', waba_id: '', access_token: '' })

  const load = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await getCloudAccount(userUuid)
      setAccount(response.data.connected ? response.data.account : null)
      setSetup(response.data.setup)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (userUuid) load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userUuid])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSaving(true)
      setError(null)
      const response = await saveCloudAccount(userUuid, {
        phone_number_id: form.phone_number_id.trim(),
        waba_id: form.waba_id.trim() || undefined,
        access_token: form.access_token.trim(),
      })
      setAccount(response.data.account)
      setSetup(response.data.setup)
      setForm({ phone_number_id: '', waba_id: '', access_token: '' })
      setEditing(false)
      toast.success('WhatsApp number connected', 'Messages to it are now answered by your bot.')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleDisconnect = async () => {
    const ok = await confirm({
      title: 'Disconnect this WhatsApp number?',
      description: 'The bot will stop answering messages sent to it. You can connect it again later.',
      confirmLabel: 'Disconnect',
      danger: true,
    })
    if (!ok) return
    try {
      setSaving(true)
      await deleteCloudAccount(userUuid)
      setAccount(null)
      toast.success('WhatsApp number disconnected')
    } catch (err: any) {
      toast.error('Couldn’t disconnect', err.message)
    } finally {
      setSaving(false)
    }
  }

  const setupMissing = setup
    ? ([
        !setup.verify_token_configured && 'WHATSAPP_VERIFY_TOKEN',
        !setup.app_secret_configured && 'WHATSAPP_APP_SECRET',
        !setup.encryption_configured && 'TOKEN_ENCRYPTION_KEY',
      ].filter(Boolean) as string[])
    : []

  const showForm = !account || editing

  return (
    <Card>
      <div className="flex items-start gap-3 p-5 pb-4">
        <span className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', account ? 'bg-ok-soft text-ok-ink' : 'bg-brand-soft text-brand-ink')}>
          {account ? <CheckCircle className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-[15px] font-semibold text-ink">WhatsApp Business number</h2>
            {loading ? <Skeleton className="h-5 w-20 rounded-full" /> : account ? <Badge tone="ok" dot>Connected</Badge> : <Badge tone="neutral" dot>Not connected</Badge>}
          </div>
          <p className="text-sm text-muted mt-0.5">Meta&apos;s official Cloud API. Use this for real customers.</p>
        </div>
      </div>

      <div className="px-5 pb-5 space-y-4">
        {error && <Alert tone="danger" onDismiss={() => setError(null)}>{error}</Alert>}
        {setupMissing.length > 0 && (
          <Alert tone="warn" title="The server needs a bit more setup">
            Add <span className="font-mono">{setupMissing.join(', ')}</span> to <span className="font-mono">backend/.env</span>, then restart the backend.
          </Alert>
        )}

        {loading ? (
          <div className="space-y-3"><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /></div>
        ) : account && !editing ? (
          <>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-px rounded-xl overflow-hidden ring-1 ring-line bg-line">
              {[
                ['Number', account.display_phone_number || '—', false],
                ['Name on WhatsApp', account.verified_name || '—', false],
                ['Phone number ID', account.phone_number_id, true],
                ['Business account ID', account.waba_id || '—', true],
              ].map(([label, value, mono]) => (
                <div key={label as string} className="bg-surface px-4 py-3">
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className={cn('text-sm text-ink mt-0.5 truncate', mono ? 'font-mono' : 'font-medium')}>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => setEditing(true)} disabled={saving}>Update access token</Button>
              <Button size="sm" variant="ghost" className="text-danger-ink hover:bg-danger-soft hover:text-danger-ink" onClick={handleDisconnect} loading={saving}>
                Disconnect
              </Button>
            </div>
          </>
        ) : (
          showForm && (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Phone number ID" htmlFor="cloud-pnid">
                  <Input
                    id="cloud-pnid"
                    required
                    inputMode="numeric"
                    value={form.phone_number_id}
                    onChange={(e) => setForm({ ...form, phone_number_id: e.target.value })}
                    placeholder={account?.phone_number_id || 'e.g. 106540352242922'}
                  />
                </Field>
                <Field label="Business account ID" optional htmlFor="cloud-waba">
                  <Input
                    id="cloud-waba"
                    inputMode="numeric"
                    value={form.waba_id}
                    onChange={(e) => setForm({ ...form, waba_id: e.target.value })}
                    placeholder={account?.waba_id || 'e.g. 102290129340398'}
                  />
                </Field>
              </div>
              <Field label="Access token" htmlFor="cloud-token" hint="Checked with Meta before saving, then stored encrypted. It's never shown again.">
                <Input
                  id="cloud-token"
                  required
                  type="password"
                  autoComplete="off"
                  value={form.access_token}
                  onChange={(e) => setForm({ ...form, access_token: e.target.value })}
                  placeholder="Permanent token from a Meta system user"
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="primary" loading={saving}>
                  {saving ? 'Checking with Meta…' : account ? 'Save token' : 'Connect number'}
                </Button>
                {editing && <Button onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>}
              </div>
            </form>
          )
        )}

        {!loading && setup && (
          <div className="rounded-xl bg-subtle/70 ring-1 ring-inset ring-line">
            <button
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              aria-expanded={showHelp}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-ink"
            >
              Where do I find these, and what goes in Meta&apos;s dashboard?
              <ChevronDown className={cn('w-4 h-4 text-faint transition-transform', showHelp && 'rotate-180')} />
            </button>
            {showHelp && (
              <div className="px-4 pb-4 space-y-3 text-sm text-muted">
                <ol className="list-decimal pl-5 space-y-1">
                  <li>In Meta for Developers, open your app → WhatsApp → <em>API Setup</em>. Copy the <strong className="text-ink">Phone number ID</strong> and the <strong className="text-ink">Business account ID</strong>.</li>
                  <li>Create a permanent token: Business settings → System users → Generate token, with <span className="font-mono text-xs">whatsapp_business_messaging</span> access.</li>
                  <li>Under WhatsApp → <em>Configuration</em>, set the webhook below and subscribe to <span className="font-mono text-xs">messages</span>.</li>
                </ol>
                <div className="space-y-2">
                  <div>
                    <p className="text-xs mb-1">Callback URL</p>
                    <CopyText label="Callback URL" value={`https://<your public backend address>${setup.webhook_path}`} />
                  </div>
                  <p className="text-xs">
                    Verify token: the <span className="font-mono text-ink">WHATSAPP_VERIFY_TOKEN</span> value from <span className="font-mono">backend/.env</span>. For local testing, expose{' '}
                    <span className="font-mono text-ink">{BACKEND_ORIGIN}</span> with a tunnel such as cloudflared or ngrok.
                  </p>
                </div>
                <a
                  href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-brand-ink font-medium hover:underline"
                >
                  Meta&apos;s getting-started guide <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}
