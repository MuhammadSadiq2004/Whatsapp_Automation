'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getUserEmail } from '@/lib/auth'
import {
  listContacts,
  importContacts,
  setSubscription,
  type Contact,
  type ContactFilter,
  type ImportSummary,
} from '@/lib/campaignApi'
import { Upload, FileSpreadsheet, Loader, CheckCircle } from '@/components/Icons'
import { useConfirm } from '@/components/ui/feedback'

const FILTERS: { key: ContactFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'subscribed', label: 'Subscribed' },
  { key: 'unsubscribed', label: 'Unsubscribed' },
  { key: 'no_consent', label: 'No consent' },
]

function lastSeen(iso: string | null) {
  if (!iso) return 'Never messaged'
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  if (days < 1) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 60) return `${days} days ago`
  return new Date(iso).toLocaleDateString()
}

function StatusBadge({ contact }: { contact: Contact }) {
  if (contact.opted_out_at) {
    return <span className="px-2 py-0.5 rounded text-xs bg-danger-soft text-danger-ink" title={contact.opt_out_reason || ''}>Unsubscribed</span>
  }
  if (contact.opted_in) return <span className="px-2 py-0.5 rounded text-xs bg-ok-soft text-ok-ink">Subscribed</span>
  return <span className="px-2 py-0.5 rounded text-xs bg-line-strong text-ink">No consent</span>
}

export default function ContactsPage() {
  const confirm = useConfirm()
  const [userUuid] = useState(() => getUserEmail())
  const [filter, setFilter] = useState<ContactFilter>('all')
  const [search, setSearch] = useState('')
  const [contacts, setContacts] = useState<Contact[]>([])
  const [counts, setCounts] = useState<Record<ContactFilter, number>>({ all: 0, subscribed: 0, unsubscribed: 0, no_consent: 0 })
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [file, setFile] = useState<File | null>(null)
  const [consent, setConsent] = useState(false)
  const [importTags, setImportTags] = useState('')
  const [importing, setImporting] = useState(false)
  const [summary, setSummary] = useState<ImportSummary | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    if (!userUuid) return
    try {
      const result = await listContacts(userUuid, filter, search)
      setContacts(result.data)
      setCounts(result.counts)
      setTotal(result.total)
      setError(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [userUuid, filter, search])

  useEffect(() => {
    const timer = setTimeout(load, 250) // wait for typing to pause
    return () => clearTimeout(timer)
  }, [load])

  const pickFile = (f: File | undefined | null) => {
    if (!f) return
    const ext = f.name.split('.').pop()?.toLowerCase()
    if (ext !== 'csv' && ext !== 'json') {
      setError('Choose a CSV or JSON file (in Excel: File → Save As → CSV).')
      return
    }
    setFile(f)
    setSummary(null)
    setError(null)
  }

  const runImport = async () => {
    if (!file) return
    setImporting(true)
    setError(null)
    try {
      const result = await importContacts(userUuid, file, consent, importTags)
      setSummary(result.data)
      setFile(null)
      if (fileInput.current) fileInput.current.value = ''
      await load()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setImporting(false)
    }
  }

  const unsubscribe = async (contact: Contact) => {
    if (!(await confirm({ title: `Unsubscribe ${contact.name || '+' + contact.phone}?`, description: 'They will get no more campaign messages. The bot still answers their chats.', confirmLabel: 'Unsubscribe', danger: true }))) return
    try {
      await setSubscription(userUuid, contact.phone, false)
      await load()
    } catch (err: any) {
      setError(err.message)
    }
  }

  const subscribe = async (contact: Contact) => {
    if (!(await confirm({ title: `Subscribe ${contact.name || '+' + contact.phone} again?`, description: 'Only do this if they agreed to receive your promotional messages.', confirmLabel: 'Subscribe again' }))) return
    try {
      await setSubscription(userUuid, contact.phone, true)
      await load()
    } catch (err: any) {
      setError(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink mb-1">Contacts</h1>
        <p className="text-muted">
          Everyone who messages you is added automatically. Customers who reply STOP are never sent campaigns.
        </p>
      </div>

      {error && (
        <div className="bg-danger-soft border border-danger/30 rounded-lg p-4 flex justify-between gap-4">
          <p className="text-danger-ink text-sm">{error}</p>
          <button onClick={() => setError(null)} className="text-danger-ink text-sm hover:text-ink">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Import */}
        <div className="bg-surface rounded-xl p-6 border border-line space-y-4 h-fit">
          <h2 className="text-xl font-bold text-ink">Import contacts</h2>
          <div
            className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
              isDragging ? 'border-brand bg-brand-soft' : 'border-line-strong hover:border-brand'
            }`}
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); pickFile(e.dataTransfer.files?.[0]) }}
          >
            <Upload className="w-8 h-8 text-muted mx-auto mb-2" />
            <p className="text-ink font-medium">{file ? file.name : 'Drop a CSV file or click to choose'}</p>
            <p className="text-xs text-muted mt-1">Columns: phone, name, tags (tags separated by ;)</p>
            <input ref={fileInput} type="file" accept=".csv,.json" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} />
          </div>

          <div>
            <label className="block text-sm text-ink mb-1">Add tags to everyone in this file (optional)</label>
            <input
              value={importTags}
              onChange={(e) => setImportTags(e.target.value)}
              placeholder="e.g. winter-fair, lahore"
              className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-ink placeholder-faint focus:outline-none focus:border-brand"
            />
          </div>

          <label className="flex gap-3 items-start text-sm text-ink cursor-pointer">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
            <span>
              These people agreed to receive promotional WhatsApp messages from us.
              <span className="block text-xs text-faint mt-1">
                Without this they are saved but not sent campaigns. Messaging people who didn&apos;t agree gets numbers blocked by WhatsApp.
              </span>
            </span>
          </label>

          <button
            disabled={!file || importing}
            onClick={runImport}
            className="w-full py-3 bg-brand hover:bg-brand-strong text-white rounded-lg font-semibold disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {importing ? <><Loader className="w-4 h-4 animate-spin" /> Importing...</> : <><FileSpreadsheet className="w-5 h-5" /> Import</>}
          </button>

          {summary && (
            <div className="bg-subtle rounded-lg p-4 text-sm space-y-1">
              <p className="text-ok-ink flex items-center gap-2"><CheckCircle className="w-4 h-4" /> {summary.added} added, {summary.updated} already existed</p>
              {summary.duplicates > 0 && <p className="text-muted">{summary.duplicates} repeated in the file (imported once)</p>}
              {summary.opted_out_kept > 0 && <p className="text-muted">{summary.opted_out_kept} had unsubscribed and stay unsubscribed</p>}
              {summary.invalid > 0 && (
                <p className="text-warn-ink">
                  {summary.invalid} skipped: not a valid phone number ({summary.invalid_examples.join(', ')}{summary.invalid > summary.invalid_examples.length ? ', ...' : ''})
                </p>
              )}
            </div>
          )}
        </div>

        {/* List */}
        <div className="xl:col-span-2 card overflow-hidden">
          <div className="p-4 border-b border-line flex gap-3 flex-wrap items-center justify-between">
            <div className="flex gap-2 flex-wrap">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                    filter === f.key ? 'bg-brand text-white' : 'bg-subtle text-ink hover:bg-line'
                  }`}
                >
                  {f.label} <span className="text-xs opacity-75">{counts[f.key]}</span>
                </button>
              ))}
            </div>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, number or tag"
              className="px-3 py-1.5 bg-surface border border-line rounded-lg text-ink text-sm placeholder-faint focus:outline-none focus:border-brand w-60"
            />
          </div>
          {loading ? (
            <div className="p-6 text-muted flex items-center gap-2"><Loader className="w-4 h-4 animate-spin" /> Loading...</div>
          ) : contacts.length === 0 ? (
            <p className="p-6 text-muted text-center">
              {counts.all === 0 ? 'No contacts yet. They appear when customers message you, or import a file.' : 'No contacts match.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-muted border-b border-line">
                  <tr>
                    <th className="px-4 py-2 font-medium">Contact</th>
                    <th className="px-4 py-2 font-medium">Tags</th>
                    <th className="px-4 py-2 font-medium">Last message</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {contacts.map((c) => (
                    <tr key={c.id} className="text-ink">
                      <td className="px-4 py-2">
                        <p className="text-ink">{c.name || '—'}</p>
                        <p className="text-xs text-muted">+{c.phone}</p>
                      </td>
                      <td className="px-4 py-2">
                        <div className="flex gap-1 flex-wrap">
                          {c.tags.map((t) => <span key={t} className="px-2 py-0.5 rounded bg-subtle text-xs text-ink whitespace-nowrap">{t}</span>)}
                        </div>
                      </td>
                      <td className="px-4 py-2 text-muted whitespace-nowrap">{lastSeen(c.last_seen_at)}</td>
                      <td className="px-4 py-2"><StatusBadge contact={c} /></td>
                      <td className="px-4 py-2 text-right whitespace-nowrap">
                        {c.opted_in && !c.opted_out_at && (
                          <button onClick={() => unsubscribe(c)} className="text-xs text-muted hover:text-danger-ink">Unsubscribe</button>
                        )}
                        {!c.opted_in && !c.opted_out_at && (
                          <button onClick={() => subscribe(c)} className="text-xs text-muted hover:text-ok-ink">Mark as agreed</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {total > contacts.length && <p className="p-3 text-xs text-faint text-center">Showing {contacts.length} of {total}. Search to narrow down.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
