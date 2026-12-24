'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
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
import { CalendarClock, Plus, Users, Loader, X, Info } from '@/components/Icons'
import { useConfirm } from '@/components/ui/feedback'

const STATUS_STYLES: Record<Campaign['status'], string> = {
  sending: 'bg-info-soft text-info-ink',
  paused: 'bg-warn-soft text-warn-ink',
  completed: 'bg-ok-soft text-ok-ink',
  cancelled: 'bg-line-strong text-ink',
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
  return v === null ? '—' : `${v}%`
}

// ---------------------------------------------------------------------------

function CampaignCard({ campaign, userUuid, onChanged }: { campaign: Campaign; userUuid: string; onChanged: () => void }) {
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)
  const [details, setDetails] = useState<Campaign | null>(null)
  const [error, setError] = useState<string | null>(null)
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
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const toggleDetails = async () => {
    if (details) return setDetails(null)
    try {
      setDetails((await getCampaign(userUuid, campaign.id)).data)
    } catch (err: any) {
      setError(err.message)
    }
  }

  const metrics = [
    { label: 'Sent', value: s.sent, detail: `of ${s.total}` },
    { label: 'Delivered', value: s.delivered, detail: pct(s.delivery_rate) },
    { label: 'Read', value: s.read, detail: pct(s.read_rate) },
    { label: 'Failed', value: s.failed, detail: s.skipped ? `${s.skipped} skipped` : pct(s.failure_rate) },
  ]

  return (
    <div className="bg-surface rounded-xl p-5 border border-line space-y-4">
      <div className="flex justify-between items-start gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-ink truncate">{campaign.name}</h3>
          <p className="text-xs text-muted">
            {campaign.template_name} · {new Date(campaign.started_at).toLocaleString()}
            {campaign.audience.tags?.length ? ` · tags: ${campaign.audience.tags.join(', ')}` : ''}
            {campaign.audience.last_seen_days ? ` · active in last ${campaign.audience.last_seen_days} days` : ''}
          </p>
        </div>
        <span className={`px-2 py-0.5 rounded text-xs capitalize whitespace-nowrap ${STATUS_STYLES[campaign.status]}`}>{campaign.status}</span>
      </div>

      {campaign.status_reason && campaign.status !== 'completed' && (
        <p className={`text-xs ${campaign.status === 'paused' && !campaign.status_reason.startsWith('Paused by') ? 'text-warn-ink' : 'text-muted'}`}>
          {campaign.status_reason}
        </p>
      )}

      {s.pending > 0 && (
        <div>
          <div className="flex justify-between text-xs text-muted mb-1">
            <span>Sending…</span>
            <span>{done} / {s.total}</span>
          </div>
          <div className="h-2 bg-subtle rounded overflow-hidden">
            <div className="h-2 bg-brand transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-4 gap-2">
        {metrics.map((m) => (
          <div key={m.label} className="bg-subtle rounded-lg p-3">
            <p className="text-xs text-muted">{m.label}</p>
            <p className="text-xl font-bold text-ink">{m.value}</p>
            <p className="text-xs text-faint">{m.detail}</p>
          </div>
        ))}
      </div>

      {error && <p className="text-xs text-danger-ink">{error}</p>}

      <div className="flex gap-2 flex-wrap items-center">
        {campaign.status === 'sending' && (
          <button disabled={busy} onClick={() => act('pause')} className="px-3 py-1.5 rounded-lg text-sm bg-subtle text-ink hover:bg-line-strong disabled:opacity-50">Pause</button>
        )}
        {campaign.status === 'paused' && (
          <button disabled={busy} onClick={() => act('resume')} className="px-3 py-1.5 rounded-lg text-sm bg-brand text-white hover:opacity-90 disabled:opacity-50">Resume</button>
        )}
        {(campaign.status === 'sending' || campaign.status === 'paused') && (
          <button disabled={busy} onClick={() => act('cancel')} className="px-3 py-1.5 rounded-lg text-sm text-muted hover:text-danger-ink disabled:opacity-50">Cancel</button>
        )}
        {s.failed > 0 && (
          <button onClick={toggleDetails} className="ml-auto text-xs text-muted hover:text-ink underline">
            {details ? 'Hide failures' : 'Why did some fail?'}
          </button>
        )}
      </div>

      {details?.recent_failures && (
        <ul className="text-xs text-muted space-y-1 bg-subtle rounded-lg p-3 max-h-48 overflow-y-auto">
          {details.recent_failures.map((f) => (
            <li key={f.phone}><span className="text-ink">{f.name || `+${f.phone}`}</span>: {f.error || 'Delivery failed'}</li>
          ))}
        </ul>
      )}
    </div>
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
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([listTemplates(userUuid), listContacts(userUuid, 'subscribed', '')])
      .then(([t, c]) => {
        setTemplates(t.data.filter((x) => x.status === 'APPROVED' && x.category === 'MARKETING'))
        setAllTags(c.tags)
      })
      .catch((err) => setError(err.message))
  }, [userUuid])

  const template = useMemo(() => templates?.find((t) => `${t.name}|${t.language}` === templateKey) || null, [templates, templateKey])
  const audience: Audience = useMemo(() => ({ ...(tags.length ? { tags } : {}), ...(lastSeenDays ? { last_seen_days: lastSeenDays } : {}) }), [tags, lastSeenDays])

  useEffect(() => {
    setAudienceCount(null)
    const timer = setTimeout(() => {
      previewAudience(userUuid, audience).then((r) => setAudienceCount(r.data.count)).catch(() => setAudienceCount(null))
    }, 200)
    return () => clearTimeout(timer)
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
      setError(err.message)
      setSending(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div className="card w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="p-5 border-b border-line flex justify-between items-center">
          <h2 className="text-xl font-bold text-ink">New campaign</h2>
          <button onClick={onClose} className="text-muted hover:text-ink"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-5">
          {templates === null ? (
            <div className="text-muted flex items-center gap-2"><Loader className="w-4 h-4 animate-spin" /> Loading templates...</div>
          ) : templates.length === 0 ? (
            <div className="bg-warn-soft border border-warn/30 rounded-lg p-4 text-sm text-warn-ink">
              You need an approved <b>Marketing</b> template first. Create one in WhatsApp Manager, then sync it on the{' '}
              <Link href="/dashboard/templates" className="underline">Templates</Link> page.
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm text-ink mb-1">Campaign name (only you see this)</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Winter sale – December"
                  className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-ink placeholder-faint focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-sm text-ink mb-1">Template</label>
                <select
                  value={templateKey}
                  onChange={(e) => chooseTemplate(e.target.value)}
                  className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-ink focus:outline-none focus:border-brand"
                >
                  <option value="">Choose an approved marketing template</option>
                  {templates.map((t) => (
                    <option key={`${t.name}|${t.language}`} value={`${t.name}|${t.language}`}>{t.name} ({t.language})</option>
                  ))}
                </select>
              </div>

              {template && (
                <div className="space-y-3">
                  {params.map((value, i) => (
                    <div key={i}>
                      <label className="block text-sm text-ink mb-1">Value for {`{{${i + 1}}}`}</label>
                      <input
                        value={value}
                        onChange={(e) => setParams(params.map((p, j) => (j === i ? e.target.value : p)))}
                        placeholder={i === 0 ? 'e.g. {name}' : ''}
                        className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-ink placeholder-faint focus:outline-none focus:border-brand"
                      />
                    </div>
                  ))}
                  {params.length > 0 && (
                    <p className="text-xs text-muted flex items-center gap-1"><Info className="w-3 h-3" /> Type {'{name}'} to insert each customer&apos;s name.</p>
                  )}
                  <div>
                    <p className="text-xs text-muted mb-1">Preview</p>
                    <div className="bg-[#0b141a] rounded-lg p-4">
                      <div className="bg-[#005c4b] text-ink text-sm rounded-lg px-3 py-2 max-w-[85%] whitespace-pre-wrap">
                        {fillBody(template.body_text || '', params)}
                      </div>
                    </div>
                    {!/stop/i.test(template.body_text || '') && (
                      <p className="text-xs text-faint mt-1">Tip: mention “Reply STOP to unsubscribe” in your template, or add Meta&apos;s opt-out button to it.</p>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <p className="text-sm text-ink flex items-center gap-2"><Users className="w-4 h-4" /> Who gets it</p>
                {allTags.length > 0 && (
                  <div>
                    <p className="text-xs text-muted mb-1">Only contacts with any of these tags (none selected = everyone)</p>
                    <div className="flex gap-2 flex-wrap">
                      {allTags.map((t) => (
                        <button
                          key={t}
                          onClick={() => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}
                          className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                            tags.includes(t) ? 'bg-brand border-brand text-white' : 'border-line-strong text-ink hover:border-line-strong'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <select
                  value={lastSeenDays}
                  onChange={(e) => setLastSeenDays(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-ink focus:outline-none focus:border-brand"
                >
                  {LAST_SEEN_OPTIONS.map((o) => <option key={o.days} value={o.days}>{o.label}</option>)}
                </select>
                <p className="text-sm text-ink">
                  {audienceCount === null ? 'Counting…' : `${audienceCount} subscribed contact${audienceCount === 1 ? '' : 's'}`}
                  <span className="text-faint"> · people who replied STOP are always left out</span>
                </p>
              </div>
            </>
          )}

          {error && <div className="bg-danger-soft border border-danger/30 rounded-lg p-3 text-danger-ink text-sm">{error}</div>}
        </div>

        <div className="p-5 border-t border-line flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-ink hover:text-ink">Close</button>
          <button
            disabled={!ready || sending}
            onClick={submit}
            className="px-6 py-2 bg-brand hover:bg-brand-strong text-white rounded-lg font-semibold disabled:opacity-50"
          >
            {sending ? 'Starting…' : audienceCount ? `Send to ${audienceCount}` : 'Send'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------

export default function CampaignsPage() {
  const [userUuid] = useState(() => getUserEmail())
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  const load = useCallback(async () => {
    if (!userUuid) return
    try {
      setCampaigns((await listCampaigns(userUuid)).data)
      setError(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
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
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink mb-1">Campaigns</h1>
          <p className="text-muted">Send promotions to your subscribed customers with an approved WhatsApp template</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-6 py-3 bg-brand hover:bg-brand-strong text-white rounded-lg font-semibold hover:shadow-lg transition-all flex items-center gap-2"
        >
          <Plus className="w-5 h-5" /> New campaign
        </button>
      </div>

      {error && <div className="bg-danger-soft border border-danger/30 rounded-lg p-4 text-danger-ink text-sm">{error}</div>}

      {loading ? (
        <div className="text-muted flex items-center gap-2"><Loader className="w-4 h-4 animate-spin" /> Loading...</div>
      ) : campaigns.length === 0 ? (
        <div className="bg-surface rounded-xl p-10 border border-line text-center text-muted space-y-2">
          <CalendarClock className="w-10 h-10 mx-auto" />
          <p>No campaigns yet.</p>
          <p className="text-sm">
            You&apos;ll need a WhatsApp Business number (Chatbot page), an approved marketing template (Templates page) and subscribed contacts (Contacts page).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {campaigns.map((c) => <CampaignCard key={c.id} campaign={c} userUuid={userUuid} onChanged={load} />)}
        </div>
      )}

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
