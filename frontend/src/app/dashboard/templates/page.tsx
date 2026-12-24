'use client'

import { useCallback, useEffect, useState } from 'react'
import { getUserEmail } from '@/lib/auth'
import { listTemplates, syncTemplates, type WhatsAppTemplate } from '@/lib/campaignApi'
import { ExternalLink, Loader, RefreshCw, Sparkles } from '@/components/Icons'

const STATUS_STYLES: Record<string, string> = {
  APPROVED: 'bg-ok-soft text-ok-ink',
  PENDING: 'bg-warn-soft text-warn-ink',
  REJECTED: 'bg-danger-soft text-danger-ink',
  PAUSED: 'bg-warn-soft text-warn-ink',
  DISABLED: 'bg-line-strong text-ink',
}

export default function TemplatesPage() {
  const [userUuid] = useState(() => getUserEmail())
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!userUuid) return
    try {
      setTemplates((await listTemplates(userUuid)).data)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [userUuid])

  useEffect(() => {
    load()
  }, [load])

  const sync = async () => {
    setSyncing(true)
    setError(null)
    try {
      setTemplates((await syncTemplates(userUuid)).data)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSyncing(false)
    }
  }

  const lastSync = templates.length ? new Date(Math.max(...templates.map((t) => new Date(t.synced_at).getTime()))) : null

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink mb-1">Message Templates</h1>
          <p className="text-muted max-w-2xl">
            WhatsApp only allows promotional messages through templates that Meta has approved. Create them in WhatsApp Manager, then sync them here.
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href="https://business.facebook.com/wa/manage/message-templates/"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 bg-surface text-ink rounded-lg hover:bg-line flex items-center gap-2 text-sm"
          >
            <ExternalLink className="w-4 h-4" /> WhatsApp Manager
          </a>
          <button
            onClick={sync}
            disabled={syncing}
            className="px-4 py-2 bg-brand hover:bg-brand-strong text-white rounded-lg font-semibold disabled:opacity-50 flex items-center gap-2 text-sm"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} /> {syncing ? 'Syncing...' : 'Sync from Meta'}
          </button>
        </div>
      </div>

      {error && <div className="bg-danger-soft border border-danger/30 rounded-lg p-4 text-danger-ink text-sm">{error}</div>}

      {loading ? (
        <div className="text-muted flex items-center gap-2"><Loader className="w-4 h-4 animate-spin" /> Loading...</div>
      ) : templates.length === 0 ? (
        <div className="bg-surface rounded-xl p-10 border border-line text-center text-muted">
          <Sparkles className="w-10 h-10 mx-auto mb-3" />
          <p>No templates yet. Create a <span className="text-ink">Marketing</span> template in WhatsApp Manager, wait for approval, then click <span className="text-ink">Sync from Meta</span>.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {templates.map((t) => (
              <div key={t.id} className="bg-surface rounded-xl p-5 border border-line flex flex-col gap-3">
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <h3 className="text-ink font-semibold break-words">{t.name}</h3>
                    <p className="text-xs text-muted">{t.language} · {t.category ? t.category.charAt(0) + t.category.slice(1).toLowerCase() : '—'}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-xs whitespace-nowrap ${STATUS_STYLES[t.status || ''] || 'bg-line-strong text-ink'}`}>
                    {t.status ? t.status.charAt(0) + t.status.slice(1).toLowerCase() : 'Unknown'}
                  </span>
                </div>
                <p className="text-sm text-ink bg-subtle rounded-lg p-3 whitespace-pre-wrap flex-1">{t.body_text || '(no text body)'}</p>
                <p className="text-xs text-faint">
                  {t.status === 'APPROVED' && t.category === 'MARKETING'
                    ? 'Can be used for campaigns'
                    : t.category !== 'MARKETING'
                      ? 'Not a marketing template: not used for campaigns'
                      : 'Usable once Meta approves it'}
                </p>
              </div>
            ))}
          </div>
          {lastSync && <p className="text-xs text-faint">Last synced {lastSync.toLocaleString()}</p>}
        </>
      )}
    </div>
  )
}
