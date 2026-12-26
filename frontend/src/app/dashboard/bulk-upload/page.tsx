'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getUserEmail } from '@/lib/auth'
import { shortDate } from '@/lib/billingApi'
import {
  listContacts,
  importContacts,
  setSubscription,
  type Contact,
  type ContactFilter,
  type ImportSummary,
} from '@/lib/campaignApi'
import { Upload, Users } from '@/components/Icons'
import { Alert, Avatar, Badge, Button, Card, CardHeader, EmptyState, Field, Input, ErrorAlert, Reveal, PageHeader, SearchInput, Segmented, cn } from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { TableSkeleton } from '@/components/ui/skeletons'
import { useConfirm } from '@/components/ui/feedback'

const FILTERS: { value: ContactFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'subscribed', label: 'Subscribed' },
  { value: 'unsubscribed', label: 'Unsubscribed' },
  { value: 'no_consent', label: 'No consent' },
]

function lastSeen(iso: string | null) {
  if (!iso) return 'Never messaged'
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  if (days < 1) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 60) return `${days} days ago`
  return shortDate(iso)
}

function StatusBadge({ contact }: { contact: Contact }) {
  if (contact.opted_out_at) {
    return <span title={contact.opt_out_reason || undefined}><Badge>Unsubscribed</Badge></span>
  }
  if (contact.opted_in) return <Badge tone="ok">Subscribed</Badge>
  return <Badge tone="warn">No consent</Badge>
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
  const [error, setError] = useState<Problem | null>(null)
  const [importError, setImportError] = useState<Problem | null>(null)

  const [file, setFile] = useState<File | null>(null)
  const [consent, setConsent] = useState(false)
  const [importTags, setImportTags] = useState('')
  const [importing, setImporting] = useState(false)
  const [summary, setSummary] = useState<ImportSummary | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const lastRequest = useRef(0)
  const load = useCallback(async (): Promise<void> => {
    if (!userUuid) return
    const request = ++lastRequest.current
    try {
      const result = await listContacts(userUuid, filter, search)
      if (request !== lastRequest.current) return // a newer search was typed
      setContacts(result.data)
      setCounts(result.counts)
      setTotal(result.total)
      setLoading(false)
      setError(null)
    } catch (err: any) {
      if (request === lastRequest.current) setError(problem(err, 'Couldn’t load your contacts', load))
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
      setImportError({ title: 'We can’t import this file', why: 'Contacts are read from CSV and JSON files only.', fix: 'In Excel or Google Sheets, save it as CSV and choose it again.' })
      return
    }
    setFile(f)
    setSummary(null)
    setImportError(null)
  }

  const runImport = async () => {
    if (!file) return
    setImporting(true)
    setImportError(null)
    try {
      const result = await importContacts(userUuid, file, consent, importTags)
      setSummary(result.data)
      setFile(null)
      if (fileInput.current) fileInput.current.value = ''
      await load()
    } catch (err: any) {
      setImportError(problem(err, 'Couldn’t import the contacts'))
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
      setError(problem(err, 'Couldn’t unsubscribe this contact'))
    }
  }

  const subscribe = async (contact: Contact) => {
    if (!(await confirm({ title: `Subscribe ${contact.name || '+' + contact.phone} again?`, description: 'Only do this if they agreed to receive your promotional messages.', confirmLabel: 'Subscribe again' }))) return
    try {
      await setSubscription(userUuid, contact.phone, true)
      await load()
    } catch (err: any) {
      setError(problem(err, 'Couldn’t subscribe this contact'))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Contacts" description="Everyone who messages you is added automatically. Customers who reply STOP are never sent campaigns." />

      {error && <ErrorAlert problem={error} onDismiss={() => setError(null)} />}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
        {/* List */}
        <section aria-label="Your contacts" className="xl:col-span-2 min-w-0">
          <div className="pb-4 border-b border-line flex gap-3 flex-wrap items-center">
            <Segmented size="sm" label="Show" value={filter} onChange={setFilter} items={FILTERS.map((f) => ({ ...f, count: counts[f.value] }))} />
            <SearchInput value={search} onChange={setSearch} placeholder="Search contacts" className="w-full sm:w-auto sm:flex-1 sm:min-w-[12rem] sm:max-w-xs sm:ml-auto" />
          </div>
          <Reveal loading={loading} failed={!!error} skeleton={<TableSkeleton lead="face" />}>
            {() => contacts.length === 0 ? (
            <EmptyState icon={Users} title={counts.all === 0 ? 'No contacts yet' : 'No matches'} compact>
              {counts.all === 0 ? 'Customers appear here when they message you. You can also import a file.' : 'Try another search or filter.'}
            </EmptyState>
          ) : (
            <div className="relative overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-[13px] text-muted border-b border-line">
                  <tr>
                    <th className="pr-3 py-2.5 font-medium sm:min-w-[12.5rem]">Contact</th>
                    <th className="px-3 py-2.5 font-medium hidden md:table-cell">Tags</th>
                    <th className="px-3 py-2.5 font-medium hidden sm:table-cell">Last message</th>
                    <th className="px-3 py-2.5 font-medium hidden sm:table-cell">Status</th>
                    <th className="pl-3 py-2.5"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {contacts.map((c) => (
                    <tr key={c.id} className="text-ink">
                      <td className="pr-3 py-2.5">
                        <div className="flex items-center gap-3">
                          <Avatar name={c.name || c.phone} className="hidden sm:flex" />
                          <div className="min-w-0">
                            <p className="font-medium text-ink break-words">{c.name || `+${c.phone}`}</p>
                            {c.name && <p className="text-[13px] text-muted tabular-nums">+{c.phone}</p>}
                            <div className="sm:hidden mt-1"><StatusBadge contact={c} /></div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 hidden md:table-cell">
                        <div className="flex gap-1 flex-wrap">
                          {c.tags.map((t) => <Badge key={t}>{t}</Badge>)}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-muted whitespace-nowrap hidden sm:table-cell">{lastSeen(c.last_seen_at)}</td>
                      <td className="px-3 py-2.5 hidden sm:table-cell"><StatusBadge contact={c} /></td>
                      <td className="pl-3 py-2.5 text-right whitespace-nowrap">
                        {c.opted_in && !c.opted_out_at && (
                          <Button size="sm" variant="ghost" onClick={() => unsubscribe(c)}>Unsubscribe</Button>
                        )}
                        {!c.opted_in && !c.opted_out_at && (
                          <Button size="sm" variant="ghost" onClick={() => subscribe(c)}>Mark as agreed</Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {total > contacts.length && <p className="p-3 text-[13px] text-muted">Showing {contacts.length} of {total}. Search to narrow down.</p>}
            </div>
          )}
          </Reveal>
        </section>

        {/* Import */}
        <Card>
          <CardHeader title="Import contacts" description="A CSV or JSON file with columns phone, name and tags (separate tags with ;)." />
          <div className="px-5 pb-5 space-y-4">
            <button
              type="button"
              className={cn(
                'w-full border border-dashed rounded-xl px-4 py-6 text-center transition-colors',
                isDragging ? 'border-brand bg-brand-soft' : 'border-control hover:bg-subtle'
              )}
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => { e.preventDefault(); setIsDragging(false); pickFile(e.dataTransfer.files?.[0]) }}
            >
              <Upload className="w-5 h-5 text-faint mx-auto mb-2" />
              <span className="block text-sm text-ink font-medium break-words">{file ? file.name : 'Choose a file'}</span>
              <span className="block text-xs text-muted mt-0.5">{file ? 'Choose a different file' : 'or drop it here'}</span>
            </button>
            <input ref={fileInput} type="file" accept=".csv,.json" className="hidden" tabIndex={-1} aria-hidden onChange={(e) => pickFile(e.target.files?.[0])} />

            <Field label="Add tags to everyone in this file" optional htmlFor="import-tags">
              <Input id="import-tags" value={importTags} onChange={(e) => setImportTags(e.target.value)} placeholder="e.g. winter-fair, lahore" />
            </Field>

            <label className="flex gap-3 items-start text-sm text-ink cursor-pointer">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="checkbox mt-0.5" />
              <span>
                These people agreed to receive promotional WhatsApp messages from us.
                <span className="block text-xs text-muted mt-1">
                  Without this they are saved but not sent campaigns. WhatsApp blocks numbers that message people who didn&apos;t agree.
                </span>
              </span>
            </label>

            <Button variant="primary" className="w-full" disabled={!file} loading={importing} onClick={runImport}>Import contacts</Button>

            {importError && <ErrorAlert problem={importError} onDismiss={() => setImportError(null)} />}

            {summary && (
              <Alert tone="ok" title={`${summary.added} added, ${summary.updated} already existed`} onDismiss={() => setSummary(null)}>
                {summary.duplicates > 0 && <p>{summary.duplicates} repeated in the file (imported once)</p>}
                {summary.opted_out_kept > 0 && <p>{summary.opted_out_kept} had unsubscribed and stay unsubscribed</p>}
                {summary.invalid > 0 && (
                  <p>
                    {summary.invalid} skipped: not a valid phone number ({summary.invalid_examples.join(', ')}{summary.invalid > summary.invalid_examples.length ? ', …' : ''})
                  </p>
                )}
              </Alert>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
