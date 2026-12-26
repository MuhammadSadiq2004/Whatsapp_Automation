'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { getUserEmail } from '@/lib/auth'
import {
  listCampaigns,
  getCampaign,
  listTemplates,
  listContacts,
  previewAudience,
  createCampaign,
  campaignAction,
  type Audience,
  type Campaign,
  type WhatsAppTemplate,
} from '@/lib/campaignApi'
import { Check, Megaphone, Plus } from '@/components/Icons'
import { Alert, Badge, Button, ButtonLink, EmptyState, Field, Input, ErrorAlert, Reveal, Modal, PageHeader, Select, cn, type Tone } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { FormSkeleton, PanelsSkeleton } from '@/components/ui/skeletons'
import { useConfirm } from '@/components/ui/feedback'

const STATUS: Record<Campaign['status'], { label: string; tone: Tone }> = {
  sending: { label: 'Sending', tone: 'info' },
  paused: { label: 'Paused', tone: 'warn' },
  completed: { label: 'Completed', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}

const LAST_SEEN_OPTIONS = [
  { days: 0, label: 'Any time' },
  { days: 7, label: 'Messaged in the last 7 days' },
  { days: 30, label: 'Messaged in the last 30 days' },
  { days: 90, label: 'Messaged in the last 90 days' },
]

/** The template body with {{n}} filled in, for the preview. */
function fillBody(body: string, params: string[]) {
  return body.replace(/\{\{\s*(\d+)\s*\}\}/g, (_, n) => {
    const value = params[Number(n) - 1]
    return value ? value.replace(/\{name\}/gi, 'Ayesha') : `{{${n}}}`
  })
}

function pct(v: number | null) {
  return v === null ? '–' : `${v}%`
}

// ---------------------------------------------------------------------------

function CampaignRow({ campaign, userUuid, onChanged }: { campaign: Campaign; userUuid: string; onChanged: () => void }) {
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)
  const [details, setDetails] = useState<Campaign | null>(null)
  const [error, setError] = useState<Problem | null>(null)
  const s = campaign.stats
  const done = s.total - s.pending
  const progress = s.total ? Math.round((done / s.total) * 100) : 0

  const act = async (action: 'pause' | 'resume' | 'cancel') => {
    if (action === 'cancel' && !(await confirm({ title: `Cancel “${campaign.name}”?`, description: "Messages not yet sent won't be sent.", confirmLabel: 'Cancel campaign', cancelLabel: 'Keep sending', danger: true }))) return
    setBusy(true)
    setError(null)
    try {
      await campaignAction(userUuid, campaign.id, action)
      onChanged()
    } catch (err: any) {
      setError(problem(err, { pause: 'Couldn’t pause the campaign', resume: 'Couldn’t resume the campaign', cancel: 'Couldn’t cancel the campaign' }[action]))
    } finally {
      setBusy(false)
    }
  }

  const toggleDetails = async () => {
    if (details) return setDetails(null)
    try {
      setDetails((await getCampaign(userUuid, campaign.id)).data)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t load the failures'))
    }
  }

  const metrics = [
    { label: 'Sent', value: s.sent, detail: `of ${s.total}` },
    { label: 'Delivered', value: s.delivered, detail: s.sent ? `${pct(s.delivery_rate)} of sent` : '' },
    { label: 'Read', value: s.read, detail: s.delivered ? `${pct(s.read_rate)} of delivered` : '' },
    { label: 'Failed', value: s.failed, detail: s.skipped ? `${s.skipped} skipped` : '', failed: true },
  ]

  return (
    <li className="py-6 space-y-4">
      <div className="flex justify-between items-start gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-ink truncate">{campaign.name}</h2>
          <p className="text-[13px] text-muted">
            {campaign.template_name}, {new Date(campaign.started_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
            {campaign.audience.tags?.length ? `, tags: ${campaign.audience.tags.join(', ')}` : ''}
            {campaign.audience.last_seen_days ? `, active in last ${campaign.audience.last_seen_days} days` : ''}
          </p>
        </div>
        <Badge tone={STATUS[campaign.status].tone} dot>{STATUS[campaign.status].label}</Badge>
      </div>

      {campaign.status_reason && campaign.status !== 'completed' && (
        <p className={`text-xs ${campaign.status === 'paused' && !campaign.status_reason.startsWith('Paused by') ? 'text-warn-ink' : 'text-muted'}`}>
          {campaign.status_reason}
        </p>
      )}

      {s.pending > 0 && (
        <div>
          <div className="flex justify-between text-xs text-muted mb-1">
            <span>{campaign.status === 'sending' ? 'Sending' : 'Stopped at'}</span>
            <span className="tabular-nums">{done} of {s.total}</span>
          </div>
          <div className="h-2 bg-line rounded-full overflow-hidden" role="progressbar" aria-label={`${campaign.name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
            <div className="h-2 bg-brand transition-[width] duration-200" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3">
        {metrics.map((m) => (
          <div key={m.label}>
            <dt className="text-[13px] text-muted">{m.label}</dt>
            <dd className="text-lg font-semibold text-ink tabular-nums">
              {m.value.toLocaleString('en-US')} <span className="text-[13px] font-normal text-muted">{m.detail}</span>
              {/* All four against everyone on the list, so they can be compared */}
              <span className="block mt-1.5 h-1.5 rounded-full bg-line overflow-hidden" aria-hidden>
                <span className={cn('block h-full rounded-full', m.failed ? 'bg-danger' : 'bg-brand')} style={{ width: `${s.total ? (m.value / s.total) * 100 : 0}%` }} />
              </span>
            </dd>
          </div>
        ))}
      </dl>

      {error && <ErrorAlert problem={error} onDismiss={() => setError(null)} />}

      <div className="flex gap-2 flex-wrap items-center empty:hidden">
        {campaign.status === 'sending' && (
          <Button size="sm" disabled={busy} onClick={() => act('pause')}>Pause</Button>
        )}
        {campaign.status === 'paused' && (
          <Button size="sm" variant="primary" disabled={busy} onClick={() => act('resume')}>Resume</Button>
        )}
        {(campaign.status === 'sending' || campaign.status === 'paused') && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => act('cancel')}>Cancel campaign</Button>
        )}
        {s.failed > 0 && (
          <Button size="sm" variant="ghost" className="ml-auto" aria-expanded={!!details} onClick={toggleDetails}>
            {details ? 'Hide failures' : 'Why did some fail?'}
          </Button>
        )}
      </div>

      {details?.recent_failures && (
        <ul className="text-xs text-muted space-y-1 bg-subtle rounded-lg p-3 max-h-48 overflow-y-auto">
          {details.recent_failures.map((f) => (
            <li key={f.phone}><span className="text-ink">{f.name || `+${f.phone}`}</span>: {f.error || 'Delivery failed'}</li>
          ))}
        </ul>
      )}
    </li>
  )
}

// ---------------------------------------------------------------------------

function CreateCampaign({ userUuid, onClose, onCreated }: { userUuid: string; onClose: () => void; onCreated: () => void }) {
  const confirm = useConfirm()
  const [templates, setTemplates] = useState<WhatsAppTemplate[] | null>(null)
  const [allTags, setAllTags] = useState<string[]>([])
  const [name, setName] = useState('')
  const [templateKey, setTemplateKey] = useState('')
  const [params, setParams] = useState<string[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [lastSeenDays, setLastSeenDays] = useState(0)
  const [audienceCount, setAudienceCount] = useState<number | null>(null)
  const [countFailed, setCountFailed] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<Problem | null>(null)

  const loadChoices = useCallback((): Promise<void> =>
    Promise.all([listTemplates(userUuid), listContacts(userUuid, 'subscribed', '')])
      .then(([t, c]) => {
        setTemplates(t.data.filter((x) => x.status === 'APPROVED' && x.category === 'MARKETING'))
        setAllTags(c.tags)
        setError(null)
      })
      .catch((err) => setError(problem(err, 'Couldn’t load your templates', loadChoices)))
  , [userUuid])
  useEffect(() => { loadChoices() }, [loadChoices])

  const template = useMemo(() => templates?.find((t) => `${t.name}|${t.language}` === templateKey) || null, [templates, templateKey])
  const audience: Audience = useMemo(() => ({ ...(tags.length ? { tags } : {}), ...(lastSeenDays ? { last_seen_days: lastSeenDays } : {}) }), [tags, lastSeenDays])

  useEffect(() => {
    let stale = false // a newer choice of tags replaced this one
    setAudienceCount(null)
    setCountFailed(false)
    const timer = setTimeout(() => {
      previewAudience(userUuid, audience)
        .then((r) => { if (!stale) setAudienceCount(r.data.count) })
        .catch(() => { if (!stale) setCountFailed(true) })
    }, 200)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [userUuid, audience])

  const chooseTemplate = (key: string) => {
    setTemplateKey(key)
    const t = templates?.find((x) => `${x.name}|${x.language}` === key)
    setParams(Array.from({ length: t?.param_count || 0 }, () => ''))
  }

  const ready = name.trim() && template && params.every((p) => p.trim()) && audienceCount
  const submit = async () => {
    if (!template || !ready) return
    if (!(await confirm({ title: `Send to ${audienceCount} contact${audienceCount === 1 ? '' : 's'} now?`, description: `“${template.name}” goes out right away. Messages can't be taken back once sent.`, confirmLabel: 'Send campaign' }))) return
    setSending(true)
    setError(null)
    try {
      await createCampaign(userUuid, {
        name: name.trim(),
        template_name: template.name,
        template_language: template.language,
        body_params: params.map((p) => p.trim()),
        audience,
      })
      onCreated()
    } catch (err: any) {
      setError(problem(err, 'The campaign wasn’t started'))
      setSending(false)
    }
  }

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      busy={sending}
      title="New campaign"
      description="Send an approved template to customers who agreed to hear from you."
      footer={
        <>
          <Button onClick={onClose} disabled={sending}>Cancel</Button>
          <Button variant="primary" disabled={!ready} loading={sending} onClick={submit}>
            {audienceCount ? `Send to ${audienceCount.toLocaleString('en-US')}` : 'Send campaign'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {error && <ErrorAlert problem={error} />}
        <Reveal className="space-y-5" loading={templates === null} failed={!!error} skeleton={<FormSkeleton />}>
          {() => !templates ? null : templates.length === 0 ? (
          <Alert tone="warn" title="You need an approved Marketing template first" action={<ButtonLink href="/dashboard/templates" size="sm">Go to Templates</ButtonLink>}>
            Create one in WhatsApp Manager, wait for Meta to approve it, then sync it here.
          </Alert>
        ) : (
          <>
            <Field label="Campaign name" htmlFor="c-name" hint="Only you see this.">
              <Input id="c-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Winter sale, December" />
            </Field>

            <Field label="Template" htmlFor="c-template">
              <Select id="c-template" value={templateKey} onChange={(e) => chooseTemplate(e.target.value)}>
                <option value="">Choose an approved marketing template</option>
                {templates.map((t) => (
                  <option key={`${t.name}|${t.language}`} value={`${t.name}|${t.language}`}>{t.name} ({t.language})</option>
                ))}
              </Select>
            </Field>

            {template && (
              <div className="space-y-4">
                {params.map((value, i) => (
                  <Field key={i} label={`Value for {{${i + 1}}}`} htmlFor={`c-param-${i}`} hint="Type {name} to insert each customer's name.">
                    <Input
                      id={`c-param-${i}`}
                      value={value}
                      onChange={(e) => setParams(params.map((p, j) => (j === i ? e.target.value : p)))}
                      placeholder={i === 0 ? 'e.g. {name}' : ''}
                    />
                  </Field>
                ))}
                <div>
                  <p className="text-sm font-medium text-ink mb-1.5">What customers will see</p>
                  <div className="bg-canvas rounded-xl p-4">
                    <div className="bg-brand-soft text-ink text-sm rounded-2xl rounded-br-md px-3.5 py-2 max-w-[85%] w-fit ml-auto whitespace-pre-wrap break-words">
                      {fillBody(template.body_text || '', params)}
                    </div>
                  </div>
                  {!/stop/i.test(template.body_text || '') && (
                    <p className="text-xs text-muted mt-1.5">Tip: mention “Reply STOP to unsubscribe” in your template, or add Meta&apos;s opt-out button to it.</p>
                  )}
                </div>
              </div>
            )}

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium text-ink mb-1.5">Who gets it</legend>
              {allTags.length > 0 && (
                <div>
                  <div className="flex gap-2 flex-wrap">
                    {allTags.map((t) => {
                      const on = tags.includes(t)
                      return (
                        <button
                          key={t}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setTags(on ? tags.filter((x) => x !== t) : [...tags, t])}
                          className={cn(
                            'tap px-3 h-8 rounded-full text-[13px] font-medium ring-1 ring-inset transition-colors',
                            on ? 'bg-brand-soft ring-brand text-brand-ink' : 'ring-control text-ink hover:bg-subtle'
                          )}
                        >
                          {on && <Check className="inline w-3.5 h-3.5 mr-1.5 -mt-0.5" />}{t}
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-xs text-muted mt-1.5">{tags.length ? 'Only contacts with any of these tags.' : 'No tag chosen: everyone subscribed.'}</p>
                </div>
              )}
              <Select aria-label="Last active" value={lastSeenDays} onChange={(e) => setLastSeenDays(Number(e.target.value))}>
                {LAST_SEEN_OPTIONS.map((o) => <option key={o.days} value={o.days}>{o.label}</option>)}
              </Select>
              <p className="text-sm text-muted" aria-live="polite">
                <span className="font-semibold text-ink">{countFailed ? 'Couldn’t count the contacts. Change the choice above to try again.' : audienceCount === null ? 'Counting…' : `${audienceCount.toLocaleString('en-US')} subscribed contact${audienceCount === 1 ? '' : 's'}`}</span>
                {!countFailed && audienceCount !== null && '.'} People who replied STOP are always left out.
              </p>
            </fieldset>
          </>
        )}
        </Reveal>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------------------

export default function CampaignsPage() {
  const [userUuid] = useState(() => getUserEmail())
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Problem | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  const load = useCallback(async (): Promise<void> => {
    if (!userUuid) return
    try {
      setCampaigns((await listCampaigns(userUuid)).data)
      setLoading(false)
      setError(null)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t load your campaigns', load))
    }
  }, [userUuid])

  const active = campaigns.some((c) => c.status === 'sending' || c.stats.pending > 0)
  useEffect(() => {
    load()
    // Refresh quickly while sending, slowly otherwise (delivery and read receipts keep arriving)
    const timer = setInterval(load, active ? 3000 : 15000)
    return () => clearInterval(timer)
  }, [load, active])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campaigns"
        description="Send an approved WhatsApp template to customers who agreed to hear from you."
        actions={
          <>
            <ButtonLink href="/dashboard/templates">Templates</ButtonLink>
            <Button variant="primary" icon={Plus} onClick={() => setShowCreate(true)}>New campaign</Button>
          </>
        }
      />

      {error && <ErrorAlert problem={error} />}

      <Reveal loading={loading} failed={!!error} skeleton={<PanelsSkeleton figures />}>
        {() => campaigns.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="No campaigns yet"
            action={
              <ol className="w-full max-w-md text-left border-y border-line divide-y divide-line">
                {[
                  { title: 'Connect a WhatsApp Business number', href: '/dashboard/chatbot?view=number', label: 'Connect number' },
                  { title: 'Get a marketing template approved', href: '/dashboard/templates', label: 'See templates' },
                  { title: 'Add contacts who agreed to messages', href: '/dashboard/bulk-upload', label: 'Add contacts' },
                ].map((s) => (
                  <li key={s.href} className="flex items-center justify-between gap-4 py-3">
                    <span className="min-w-0 text-sm font-medium text-ink">{s.title}</span>
                    <ButtonLink href={s.href} size="sm" className="shrink-0">{s.label}</ButtonLink>
                  </li>
                ))}
              </ol>
            }
          >
            Send an offer or news to many customers at once. You need three things first.
          </EmptyState>
      ) : (
        <ul className="border-y border-line divide-y divide-line">
          {campaigns.map((c) => <CampaignRow key={c.id} campaign={c} userUuid={userUuid} onChanged={load} />)}
        </ul>
      )}
      </Reveal>

      {showCreate && (
        <CreateCampaign
          userUuid={userUuid}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false)
            load()
          }}
        />
      )}
    </div>
  )
}
