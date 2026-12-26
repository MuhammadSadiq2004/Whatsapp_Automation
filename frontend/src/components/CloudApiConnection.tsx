'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  getCloudAccount,
  saveCloudAccount,
  deleteCloudAccount,
  type CloudAccount,
  type CloudSetupStatus,
} from '@/lib/whatsappApi'
import { ChevronDown } from './Icons'
import { Alert, ErrorAlert, Reveal, Badge, Button, Card, Field, Input, Skeleton, cn } from './ui'
import { problem, type Problem } from '@/lib/errors'
import { FactsSkeleton } from './ui/skeletons'
import { useConfirm, useToast } from './ui/feedback'

interface CloudApiConnectionProps {
  userUuid: string
}

/**
 * Connect the brand's WhatsApp number through Meta's official Cloud API:
 * the phone number ID and access token from Meta. The number must be linked to
 * Karoobaat's own Meta app: the webhook only accepts messages signed by that app,
 * so a shop can't use a Meta app of its own.
 */
export default function CloudApiConnection({ userUuid }: CloudApiConnectionProps) {
  const toast = useToast()
  const confirm = useConfirm()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [account, setAccount] = useState<CloudAccount | null>(null)
  const [setup, setSetup] = useState<CloudSetupStatus | null>(null)
  const [error, setError] = useState<Problem | null>(null)
  const [editing, setEditing] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [form, setForm] = useState({ phone_number_id: '', waba_id: '', access_token: '' })

  const load = async (): Promise<void> => {
    try {
      const response = await getCloudAccount(userUuid)
      setError(null)
      setAccount(response.data.connected ? response.data.account : null)
      setSetup(response.data.setup)
      setLoading(false)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t load your WhatsApp number', load))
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
      if (response.warning) setError({ title: 'Connected, but check one thing', why: response.warning })
      else toast.success('WhatsApp number connected', 'Messages to it are now answered by your bot.')
    } catch (err: any) {
      setError(problem(err, 'Couldn’t connect this number'))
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

  const notReady = setup && !(setup.verify_token_configured && setup.app_secret_configured && setup.encryption_configured)

  const showForm = !account || editing

  return (
    <Card>
      <div className="flex items-start gap-3 p-5 pb-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-[15px] font-semibold text-ink">WhatsApp Business number</h2>
            {loading ? !error && <Skeleton className="h-5 w-20 !rounded-full" /> : account ? <Badge tone="ok" dot>Connected</Badge> : <Badge tone="neutral" dot>Not connected</Badge>}
          </div>
          <p className="text-sm text-muted mt-0.5">Meta&apos;s official Cloud API. Use this for real customers.</p>
        </div>
      </div>

      <div className="px-5 pb-5 space-y-4">
        {error && <ErrorAlert problem={error} onDismiss={() => setError(null)} />}
        {notReady && (
          <Alert tone="warn" title="This connection isn’t ready yet">
            We still have to finish something on our side. <Link href="/help#contact" className="link">Contact us</Link> and we’ll tell you when you can connect.
          </Alert>
        )}

        <Reveal className="space-y-4" loading={loading} failed={!!error} skeleton={<FactsSkeleton />}>
          {() => account && !editing ? (
          <>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {[
                ['Number', account.display_phone_number || '—', false],
                ['Name on WhatsApp', account.verified_name || '—', false],
                ['Phone number ID', account.phone_number_id, true],
                ['Business account ID', account.waba_id || '—', true],
              ].map(([label, value, mono]) => (
                <div key={label as string} className="min-w-0">
                  <dt className="text-[13px] text-muted">{label}</dt>
                  <dd className={cn('text-sm text-ink mt-0.5 truncate', mono ? 'font-mono' : 'font-medium')}>{value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => { setForm({ phone_number_id: account.phone_number_id, waba_id: account.waba_id || '', access_token: '' }); setEditing(true) }} disabled={saving}>Update access token</Button>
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
                <Field label="Business account ID" htmlFor="cloud-waba">
                  <Input
                    id="cloud-waba"
                    required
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
                  placeholder="Paste the access token"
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
        </Reveal>

        {!loading && setup && (
          <div className="border-t border-line -mb-2">
            <button
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              aria-expanded={showHelp}
              className="w-full flex items-center justify-between gap-3 py-3 text-left text-sm font-medium text-ink"
            >
              How do I connect my number?
              <ChevronDown className={cn('w-4 h-4 text-faint transition-transform', showHelp && 'rotate-180')} />
            </button>
            {showHelp && (
              <div className="pb-4 space-y-3 text-sm text-muted">
                <ol className="list-decimal pl-5 space-y-2 max-w-[640px]">
                  <li><strong className="text-ink">Choose a number.</strong> A new one is easiest. A number you already use may stop working in the WhatsApp app on your phone.</li>
                  <li><strong className="text-ink">Contact us.</strong> We link the number to Karoobaat together with you. That is where the two IDs and the access token come from.</li>
                  <li><strong className="text-ink">Fill in the form above</strong> and click Connect number. We check the details with Meta before saving them.</li>
                  <li><strong className="text-ink">Try it.</strong> Send your number a message from another phone. The bot should answer.</li>
                </ol>
                <p className="max-w-[640px]">
                  You don&apos;t need to create your own Meta app: messages from another app can&apos;t reach Karoobaat.
                  An access token works like a password, so enter it only in this form, never in an email or chat.
                </p>
                <Link href="/help#contact" className="link inline-block">Contact us to connect your number</Link>
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}
