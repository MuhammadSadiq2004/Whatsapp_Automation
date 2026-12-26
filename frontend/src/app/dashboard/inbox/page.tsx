'use client'

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getUserEmail } from '@/lib/auth'
import {
  listConversations,
  getConversation,
  sendReply,
  setBotPaused,
  resolveTicket,
  type ConversationSummary,
  type Conversation,
  type InboxFilter,
  type InboxMessage,
  type Ticket,
} from '@/lib/inboxApi'
import { AlertTriangle, Bot, Check, CheckCircle, ChevronLeft, Clock, Inbox as InboxIcon, MessageCircle, Send, User, XCircle } from '@/components/Icons'
import Slip from '@/components/Slip'
import {
  Alert, Avatar, Badge, Button, EmptyState, Field, ErrorAlert, Reveal, Modal, SearchInput, Segmented, Textarea, cn, timeAgo, type Tone,
} from '@/components/ui'
import { problem, type Problem } from '@/lib/errors'
import { ChatSkeleton, RowsSkeleton } from '@/components/ui/skeletons'
import { useToast } from '@/components/ui/feedback'

const CATEGORY_LABELS: Record<string, string> = {
  delivery: 'Delivery',
  product_quality: 'Product quality',
  wrong_item: 'Wrong item',
  payment_refund: 'Payment / refund',
  pricing: 'Pricing',
  service: 'Service',
  human_request: 'Asked for a person',
  other: 'Other',
}

const SEVERITY: Record<string, { label: string; tone: Tone }> = {
  high: { label: 'High', tone: 'danger' },
  medium: { label: 'Medium', tone: 'warn' },
  low: { label: 'Low', tone: 'neutral' },
}

const INTENT_LABEL: Record<string, string> = {
  question: 'Question', order: 'Order', give_address: 'Gave an address', confirm_order: 'Confirmed order', cancel_order: 'Cancelled order',
  complaint: 'Complaint', human_request: 'Asked for a person', greeting: 'Greeting',
}

const DAY_MS = 24 * 60 * 60 * 1000

const displayName = (c: { contact_name: string | null; contact_phone: string }) => c.contact_name || `+${c.contact_phone}`

/** What to show for a message that had no words */
const wordless = (body?: string | null) =>
  body === '[audio message]' ? 'Voice message the bot couldn’t understand' : body === '[image message]' ? 'Picture' : body === '[document message]' ? 'File' : null

/** What the bot saw in a picture without words, when finding products by picture is on */
const seenInPicture = (body?: string | null) => /^\[Picture: (.+)\]$/.exec(body || '')?.[1]

const dayLabel = (iso: string) => {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date(Date.now() - DAY_MS)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

function Ticks({ status }: { status: InboxMessage['status'] }) {
  if (!status || status === 'failed') return null
  if (status === 'pending') return <Clock className="w-3 h-3" />
  const double = status === 'delivered' || status === 'read'
  return (
    <span className={cn('inline-flex', status === 'read' && 'text-info-ink')} title={status}>
      <span className="sr-only">{status}</span>
      <Check className="w-3.5 h-3.5" />
      {double && <Check className="w-3.5 h-3.5 -ml-2" />}
    </span>
  )
}

export default function InboxPage() {
  const toast = useToast()
  const [userUuid] = useState(() => getUserEmail())
  const [filter, setFilter] = useState<InboxFilter>('needs_human')
  const [counts, setCounts] = useState<Record<InboxFilter, number>>({ needs_human: 0, complaints: 0, all: 0 })
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [listLoading, setListLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [thread, setThread] = useState<{ conversation: Conversation; messages: InboxMessage[]; tickets: Ticket[] } | null>(null)
  // One draft per chat, so text meant for one customer can't be sent to another
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const replyText = (selectedId && drafts[selectedId]) || ''
  const setReplyText = (id: string, text: string) => setDrafts((d) => ({ ...d, [id]: text }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Problem | null>(null)
  const [threadError, setThreadError] = useState<Problem | null>(null)
  const [resolving, setResolving] = useState<Ticket | null>(null)
  const [resolveNote, setResolveNote] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const lastMessageCount = useRef(0)
  const composer = useRef<HTMLTextAreaElement>(null)

  const listRequest = useRef(0)
  const loadList = useCallback(async (): Promise<void> => {
    if (!userUuid) return
    const request = ++listRequest.current
    try {
      const response = await listConversations(userUuid, filter)
      if (request !== listRequest.current) return // a newer tab was chosen
      setConversations(response.data)
      setCounts(response.counts)
      setListLoading(false)
      setError(null)
    } catch (err: any) {
      if (request === listRequest.current) setError(problem(err, 'Couldn’t load your chats', loadList))
    }
  }, [userUuid, filter])

  // The chat open right now: a slow answer for the one you just left is ignored
  const openId = useRef(selectedId)
  useEffect(() => { openId.current = selectedId }, [selectedId])

  const loadThread = useCallback(async (): Promise<void> => {
    if (!userUuid || !selectedId) return
    try {
      const response = await getConversation(userUuid, selectedId)
      if (openId.current !== selectedId) return
      setThread(response.data)
      setThreadError(null)
    } catch (err: any) {
      if (openId.current === selectedId) setThreadError(problem(err, 'Couldn’t load this chat', loadThread))
    }
  }, [userUuid, selectedId])

  // Opened from a link such as /dashboard/inbox?conversation=<id>
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('conversation')
    if (id) {
      setSelectedId(id)
      setFilter('all')
    }
  }, [])

  useEffect(() => {
    setListLoading(true)
    loadList()
    const timer = setInterval(loadList, 10000)
    return () => clearInterval(timer)
  }, [loadList])

  useEffect(() => {
    setThread(null)
    setThreadError(null)
    lastMessageCount.current = 0
    loadThread()
    const timer = setInterval(loadThread, 5000)
    return () => clearInterval(timer)
  }, [loadThread])

  // Jump to the newest message when new ones arrive
  useEffect(() => {
    const count = thread?.messages.length || 0
    if (count !== lastMessageCount.current) {
      const first = lastMessageCount.current === 0
      lastMessageCount.current = count
      requestAnimationFrame(() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: first ? 'auto' : 'smooth' }))
    }
  }, [thread])

  const run = async (action: () => Promise<unknown>, failed: string, done?: string) => {
    setBusy(true)
    try {
      await action()
      await Promise.all([loadThread(), loadList()])
      if (done) toast.success(done)
      return true
    } catch (err: any) {
      toast.error(failed, err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const handleSend = async () => {
    const text = replyText.trim()
    if (!text || !selectedId || busy) return
    const ok = await run(() => sendReply(userUuid, selectedId, text), 'Your reply wasn’t sent')
    if (ok) {
      setReplyText(selectedId, '')
      composer.current?.focus()
    }
  }

  const confirmResolve = async () => {
    if (!resolving) return
    const ok = await run(() => resolveTicket(userUuid, resolving.id, resolveNote.trim()), 'Couldn’t resolve the complaint', 'Complaint resolved')
    if (ok) {
      setResolving(null)
      setResolveNote('')
    }
  }

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return conversations
    return conversations.filter((c) =>
      [c.contact_name, c.contact_phone, c.last_message?.body].some((v) => (v || '').toLowerCase().includes(q))
    )
  }, [conversations, search])

  const openTicket = thread?.tickets.find((t) => t.status !== 'resolved') || null
  const pastTickets = thread?.tickets.filter((t) => t.status === 'resolved') || []
  const conversation = thread?.conversation
  const windowClosed =
    conversation?.provider === 'cloud_api' &&
    !!conversation.last_inbound_at &&
    Date.now() - new Date(conversation.last_inbound_at).getTime() > DAY_MS

  const emptyText =
    filter === 'needs_human' ? 'Nobody is waiting for you.' : filter === 'complaints' ? 'No open complaints.' : 'When a customer writes to your WhatsApp number, the chat appears here.'

  return (
    <div className="flex flex-col h-full min-h-[420px]">
      {error && <ErrorAlert problem={error} className="m-3" />}

      <div className="flex-1 min-h-0 flex">
        {/* Conversation list */}
        <aside className={cn('w-full md:w-[300px] xl:w-[340px] shrink-0 border-r border-line flex flex-col min-h-0', selectedId && 'hidden md:flex')}>
          <div className="p-4 pb-3 space-y-3 border-b border-line">
            <h1 className="display text-2xl">Inbox</h1>
            <Segmented
              label="Show"
              size="sm"
              value={filter}
              onChange={(v) => { setFilter(v); setSelectedId(null) }}
              items={[
                { value: 'needs_human', label: 'Needs you', count: counts.needs_human, tone: 'danger' },
                { value: 'complaints', label: 'Complaints', count: counts.complaints },
                { value: 'all', label: 'All', count: counts.all },
              ]}
            />
            <SearchInput value={search} onChange={setSearch} placeholder="Name, number or message" label="Search conversations" />
          </div>
          <div className="flex-1 overflow-y-auto">
            <Reveal loading={listLoading} failed={!!error} skeleton={<RowsSkeleton rows={6} lead="face" trail={false} padded />}>
              {() => shown.length === 0 ? (
              <EmptyState icon={InboxIcon} title={search ? 'No matches' : filter === 'all' ? 'No chats yet' : 'All clear'} compact
                action={!search && filter !== 'all' && counts.all > 0 && <Button size="sm" onClick={() => setFilter('all')}>See all chats</Button>}
              >
                {search ? `Nothing matches “${search}”.` : emptyText}
              </EmptyState>
            ) : (
              <ul>
                {shown.map((c) => {
                  const active = selectedId === c.id
                  return (
                    <li key={c.id}>
                      <button
                        onClick={() => setSelectedId(c.id)}
                        aria-current={active ? 'true' : undefined}
                        className={cn(
                          'w-full text-left flex gap-3 px-4 py-3 border-b border-line transition-colors focus-visible:-outline-offset-2',
                          active ? 'bg-brand-soft' : 'hover:bg-subtle'
                        )}
                      >
                        <span className="relative">
                          <Avatar name={displayName(c)} />
                          {c.needs_human && <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-danger ring-2 ring-surface"><span className="sr-only">Needs a person</span></span>}
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-semibold text-ink truncate">{displayName(c)}</span>
                            <span className="text-xs text-muted whitespace-nowrap">{c.last_message_at ? timeAgo(c.last_message_at) : ''}</span>
                          </span>
                          <span className="block text-[13px] text-muted truncate mt-0.5">
                            {c.last_message?.direction === 'outgoing' ? (c.last_message.sender?.startsWith('agent:') ? 'You: ' : 'Bot: ') : ''}
                            {wordless(c.last_message?.body) || c.last_message?.body?.replace(/^\[(Picture: .+)\]$/, '$1') || 'No messages'}
                          </span>
                          {(c.ticket || c.bot_paused) && (
                            <span className="flex gap-1.5 mt-1.5 flex-wrap">
                              {c.ticket && (
                                <Badge tone={SEVERITY[c.ticket.severity]?.tone || 'neutral'}>{CATEGORY_LABELS[c.ticket.category] || c.ticket.category}</Badge>
                              )}
                              {c.bot_paused && <Badge>Bot paused</Badge>}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            </Reveal>
          </div>
        </aside>

        {/* Thread */}
        <section className={cn('flex-1 min-w-0 flex flex-col min-h-0', !selectedId && 'hidden md:flex')} aria-label="Conversation">
          {!selectedId ? (
            <div className="flex-1 flex items-center justify-center">
              <EmptyState icon={MessageCircle} title="Pick a conversation">
                Choose a chat to read it, reply, or hand it back to the bot.
              </EmptyState>
            </div>
          ) : (
            <>
            {threadError && (
              <div className="p-3 space-y-3">
                <ErrorAlert problem={threadError} />
                {!thread && <Button className="md:hidden" onClick={() => setSelectedId(null)}>Back to conversations</Button>}
              </div>
            )}
            <Reveal key={selectedId} fill loading={!thread} failed={!!threadError} skeleton={<ChatSkeleton />}>
              {() => thread && conversation && (
            <>
              {/* Header */}
              <div className="flex items-center gap-3 px-4 h-16 border-b border-line shrink-0">
                <Button variant="ghost" size="icon-sm" className="md:hidden -ml-1" onClick={() => setSelectedId(null)} aria-label="Back to conversations">
                  <ChevronLeft className="w-5 h-5" />
                </Button>
                <Avatar name={displayName(conversation)} className="hidden sm:flex" />
                <div className="flex-1 min-w-0">
                  <h2 className="text-sm font-semibold text-ink truncate">{displayName(conversation)}</h2>
                  <p className="text-xs text-muted truncate">
                    {conversation.bot_paused ? 'You are replying' : 'Bot is replying'}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={conversation.bot_paused ? 'secondary' : 'primary'}
                  icon={conversation.bot_paused ? Bot : User}
                  loading={busy}
                  onClick={() =>
                    run(
                      () => setBotPaused(userUuid, conversation.id, !conversation.bot_paused),
                      conversation.bot_paused ? 'Couldn’t hand the chat back' : 'Couldn’t take over the chat',
                      conversation.bot_paused ? 'The bot is answering again' : 'You took over this chat'
                    )
                  }
                >
                  {conversation.bot_paused ? <span>Hand back<span className="hidden sm:inline"> to bot</span></span> : 'Take over'}
                </Button>
              </div>

              {conversation.bot_paused && (
                <div className="px-4 py-2 text-[13px] bg-warn-soft text-warn-ink flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Bot paused: {conversation.paused_reason || 'a person is handling this chat'}. New messages wait for your reply.</span>
                </div>
              )}

              {/* The details panel is hidden on smaller screens, so the complaint sits here */}
              {openTicket && (
                <div className="xl:hidden px-4 py-2.5 border-b border-line flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] text-muted">{CATEGORY_LABELS[openTicket.category] || openTicket.category}, {(SEVERITY[openTicket.severity]?.label || '').toLowerCase()} priority</p>
                    <p className="text-sm text-ink line-clamp-2">{openTicket.summary}</p>
                  </div>
                  <Button size="sm" onClick={() => { setResolving(openTicket); setResolveNote('') }}>Resolve</Button>
                </div>
              )}

              {/* Messages */}
              <div ref={scroller} className="flex-1 overflow-y-auto px-4 py-4 bg-canvas" tabIndex={0} role="log" aria-label="Messages">
                {thread.messages.length === 0 && <p className="text-center text-sm text-muted py-10">No messages yet.</p>}
                {thread.messages.map((m, i) => {
                  const outgoing = m.direction === 'outgoing'
                  const agent = m.sender?.startsWith('agent:')
                  const newDay = i === 0 || new Date(thread.messages[i - 1].created_at).toDateString() !== new Date(m.created_at).toDateString()
                  const sameSide = i > 0 && thread.messages[i - 1].direction === m.direction && !newDay
                  return (
                    <Fragment key={m.id}>
                      {newDay && (
                        <div className="flex justify-center my-3">
                          <span className="text-xs font-medium text-muted">{dayLabel(m.created_at)}</span>
                        </div>
                      )}
                      <div className={cn('flex', outgoing ? 'justify-end' : 'justify-start', sameSide ? 'mt-1' : 'mt-3')}>
                        <div
                          className={cn(
                            'max-w-[78%] sm:max-w-[70%] rounded-2xl px-3.5 py-2',
                            outgoing
                              ? agent ? 'bg-info-soft text-ink rounded-br-md' : 'bg-brand-soft text-ink rounded-br-md'
                              : 'bg-surface text-ink rounded-bl-md ring-1 ring-line'
                          )}
                        >
                          {outgoing && !sameSide && (
                            <p className={cn('text-xs font-semibold mb-0.5', agent ? 'text-info-ink' : 'text-brand-ink')}>
                              {agent ? `You${m.sender && m.sender.length > 6 ? ` (${m.sender.slice(6)})` : ''}` : 'Bot'}
                            </p>
                          )}
                          {m.message_type === 'image' && !wordless(m.body) && <p className="text-[13px] text-muted">{seenInPicture(m.body) ? 'Picture, described by AI:' : 'Photo sent with this caption:'}</p>}
                          {m.message_type === 'audio' && !wordless(m.body) && <p className="text-[13px] text-muted">Voice message, written down by AI:</p>}
                          <p dir="auto" className="text-sm whitespace-pre-wrap break-words leading-relaxed">{wordless(m.body) || (m.message_type === 'image' && seenInPicture(m.body)) || m.body}</p>
                          <div className="flex gap-1.5 justify-end items-center mt-0.5 text-xs text-muted">
                            {!outgoing && m.sentiment === 'negative' && <span className="text-danger-ink font-medium">Unhappy</span>}
                            {!outgoing && m.intent && INTENT_LABEL[m.intent] && <span>{INTENT_LABEL[m.intent]}</span>}
                            <span title={new Date(m.created_at).toLocaleString()}>{clock(m.created_at)}</span>
                            {outgoing && <Ticks status={m.status} />}
                          </div>
                          {m.status === 'failed' && (
                            <p className="text-[13px] text-danger-ink mt-1 flex items-start gap-1"><XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> Not delivered{m.error ? `: ${m.error}` : ''}</p>
                          )}
                        </div>
                      </div>
                    </Fragment>
                  )
                })}
              </div>

              {/* Composer */}
              <div className="border-t border-line p-3 shrink-0 bg-surface">
                {windowClosed && (
                  <p className="text-[13px] text-warn-ink bg-warn-soft rounded-lg px-3 py-2 mb-2">
                    Their last message was over 24 hours ago, so WhatsApp will refuse a normal reply until they write again.
                  </p>
                )}
                <div className="flex items-end gap-2">
                  <label htmlFor="reply" className="sr-only">Reply</label>
                  <Textarea
                    id="reply"
                    ref={composer}
                    value={replyText}
                    onChange={(e) => selectedId && setReplyText(selectedId, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        handleSend()
                      }
                    }}
                    rows={1}
                    placeholder={conversation.bot_paused ? 'Write a reply…' : 'Write a reply (the bot pauses while you chat)…'}
                    className="resize-none max-h-40 min-h-[40px] py-2.5"
                  />
                  <Button variant="primary" size="icon" className="h-10 w-10 shrink-0" onClick={handleSend} disabled={!replyText.trim()} loading={busy} aria-label="Send reply">
                    {!busy && <Send className="w-[18px] h-[18px]" />}
                  </Button>
                </div>
                <p className="text-xs text-muted mt-1.5 hidden sm:block">Enter sends. Shift + Enter starts a new line.</p>
              </div>
            </>
              )}
            </Reveal>
            </>
          )}
        </section>

        {/* Details */}
        {conversation && (
          <aside className="hidden xl:flex w-64 shrink-0 border-l border-line flex-col overflow-y-auto">
            <div className="p-4 border-b border-line">
              <h3 className="text-[13px] font-medium text-muted mb-2">Customer</h3>
              <p className="text-sm text-ink tabular-nums">
                +{conversation.contact_phone}
              </p>
              <p className="text-[13px] text-muted mt-0.5">
                {conversation.provider === 'cloud_api' ? 'WhatsApp Business number' : 'QR demo connection'}
              </p>
            </div>

            <div className="p-4 space-y-4">
              <div>
                <h3 className="text-[13px] font-medium text-muted mb-2">Open complaint</h3>
                {openTicket ? (
                  <Slip paper="pink" className="!px-4 space-y-2.5">
                    <p className="font-bold pb-2 border-b-2 border-ink">{CATEGORY_LABELS[openTicket.category] || openTicket.category}</p>
                    <p className="text-sm">{openTicket.summary}</p>
                    <p className="text-[13px] font-semibold">{SEVERITY[openTicket.severity]?.label} priority</p>
                    {openTicket.escalation_reason && (
                      <p className="text-[13px]">Needs a person: {openTicket.escalation_reason}</p>
                    )}
                    <p className="text-[13px] text-muted">Opened {timeAgo(openTicket.created_at)}</p>
                    <Button variant="primary" size="sm" icon={CheckCircle} className="w-full" onClick={() => { setResolving(openTicket); setResolveNote('') }}>
                      Mark resolved
                    </Button>
                  </Slip>
                ) : (
                  <p className="text-sm text-muted">None open.</p>
                )}
              </div>

              {pastTickets.length > 0 && (
                <div>
                  <h3 className="text-[13px] font-medium text-muted mb-2">Resolved before</h3>
                  <ul className="space-y-2">
                    {pastTickets.slice(0, 5).map((t) => (
                      <li key={t.id} className="text-[13px] text-muted">
                        <span className="text-ink">{CATEGORY_LABELS[t.category] || t.category}</span>, {timeAgo(t.resolved_at || t.created_at)}
                        {t.resolution_note && <span className="block truncate">“{t.resolution_note}”</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      <Modal
        open={!!resolving}
        onClose={() => setResolving(null)}
        busy={busy}
        title="Resolve this complaint?"
        description={resolving?.summary}
        footer={
          <>
            <Button onClick={() => setResolving(null)} disabled={busy}>Cancel</Button>
            <Button variant="primary" icon={CheckCircle} loading={busy} onClick={confirmResolve}>Mark resolved</Button>
          </>
        }
      >
        <Field label="Note for your team" optional htmlFor="resolve-note" hint="For example how it was fixed. The customer doesn't see this.">
          <Textarea id="resolve-note" rows={3} value={resolveNote} onChange={(e) => setResolveNote(e.target.value)} placeholder="Sent a replacement…" />
        </Field>
      </Modal>
    </div>
  )
}
