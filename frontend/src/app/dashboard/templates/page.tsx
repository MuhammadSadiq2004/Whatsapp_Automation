'use client'

import { useCallback, useEffect, useState } from 'react'
import { getUserEmail } from '@/lib/auth'
import { listTemplates, syncTemplates, type WhatsAppTemplate } from '@/lib/campaignApi'
import { ExternalLink, RefreshCw, FileText } from '@/components/Icons'
import { Alert, Badge, Button, ButtonLink, Card, EmptyState, ErrorAlert, Reveal, PageHeader, type Tone } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { TemplatesSkeleton } from '@/components/ui/skeletons'

const STATUS_TONE: Record<string, Tone> = {
  APPROVED: 'ok',
  PENDING: 'warn',
  REJECTED: 'danger',
  PAUSED: 'warn',
  DISABLED: 'neutral',
}

export default function TemplatesPage() {
  const [userUuid] = useState(() => getUserEmail())
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<Problem | null>(null)

  const load = useCallback(async (): Promise<void> => {
    if (!userUuid) return
    try {
      setTemplates((await listTemplates(userUuid)).data)
      setError(null)
      setLoading(false)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t load your templates', load))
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
      setLoading(false)
    } catch (err: any) {
      setError(problem(err, 'Couldn’t sync with Meta'))
    } finally {
      setSyncing(false)
    }
  }

  const lastSync = templates.length ? new Date(Math.max(...templates.map((t) => new Date(t.synced_at).getTime()))) : null

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: '/dashboard/campaigns', label: 'Campaigns' }}
        title="Templates"
        description="WhatsApp only allows promotional messages through templates that Meta has approved. Create them in WhatsApp Manager, then sync them here."
        actions={
          <>
            <ButtonLink external href="https://business.facebook.com/wa/manage/message-templates/" icon={ExternalLink}>WhatsApp Manager</ButtonLink>
            <Button variant="primary" icon={RefreshCw} loading={syncing} onClick={sync}>Sync from Meta</Button>
          </>
        }
      />

      {error && <ErrorAlert problem={error} onDismiss={() => setError(null)} />}

      <Reveal className="space-y-6" loading={loading} failed={!!error} skeleton={<TemplatesSkeleton />}>
        {() => templates.length === 0 ? (
        <EmptyState icon={FileText} title="No templates yet">
          Create a <b className="text-ink">Marketing</b> template in WhatsApp Manager, wait for approval, then choose <b className="text-ink">Sync from Meta</b>.
        </EmptyState>
      ) : (
        <>
          <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates.map((t) => (
              <Card as="li" key={t.id} className="p-5 flex flex-col gap-3">
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
                    <h2 className="text-[15px] text-ink font-semibold break-words">{t.name}</h2>
                    <p className="text-[13px] text-muted">{t.language}, {t.category ? t.category.charAt(0) + t.category.slice(1).toLowerCase() : 'No category'}</p>
                  </div>
                  <Badge tone={STATUS_TONE[t.status || ''] || 'neutral'} dot>
                    {t.status ? t.status.charAt(0) + t.status.slice(1).toLowerCase() : 'Unknown'}
                  </Badge>
                </div>
                <p className="text-sm text-ink bg-brand-soft rounded-2xl rounded-br-md px-3.5 py-2.5 whitespace-pre-wrap break-words flex-1">{t.body_text || '(no text body)'}</p>
                <p className="text-[13px] text-muted">
                  {t.status === 'APPROVED' && t.category === 'MARKETING'
                    ? 'Can be used for campaigns'
                    : t.category !== 'MARKETING'
                      ? 'Not a marketing template: not used for campaigns'
                      : 'Usable once Meta approves it'}
                </p>
              </Card>
            ))}
          </ul>
          {lastSync && <p className="text-[13px] text-muted">Last synced {lastSync.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>}
        </>
      )}
      </Reveal>
    </div>
  )
}
