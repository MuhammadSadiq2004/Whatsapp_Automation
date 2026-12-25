'use client';

import { useState, useRef, useEffect } from 'react';
import { authFetch } from '@/lib/auth';
import { Image as ImageIcon, RefreshCw, Send, X } from '@/components/Icons';
import { smallJpeg } from '@/lib/picture';
import { testPictures } from '@/lib/plans.json';
import { Badge, Button, Input, cn } from '@/components/ui';

interface Understood {
  intent?: string;
  sentiment?: string;
  complaint?: { category?: string; severity?: string; needs_human?: boolean } | null;
}

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  understood?: Understood;
  image?: string;
  /** What the bot saw in the customer's picture, for the next messages */
  saw?: string;
  failed?: boolean;
}

interface ChatbotInterfaceProps {
  userUuid: string;
  recipientPhone?: string;
  onClose?: () => void;
}

const GREETING_ID = 'greeting';
const greeting = (): Message => ({
  id: GREETING_ID,
  text: `Write as if you were a customer. Nothing here is sent on WhatsApp or counted in your plan, and no orders are saved. You can try up to ${testPictures} pictures a day.`,
  sender: 'bot',
  timestamp: new Date(),
});

const SUGGESTIONS = ['What do you sell?', 'How long does delivery take?', 'I want to order 2 of your best seller', 'Aap ke paas kya hai?', 'My parcel arrived damaged'];

// Matches botService INTENTS
const INTENT_LABEL: Record<string, string> = {
  question: 'Question',
  order: 'Wants to order',
  give_address: 'Gave an address',
  confirm_order: 'Confirmed order',
  cancel_order: 'Cancelled order',
  complaint: 'Complaint',
  human_request: 'Asked for a person',
  greeting: 'Greeting',
  other: 'Other',
};

/** Show WhatsApp's *bold* and _italic_ the way the customer sees them. */
const formatted = (text: string) =>
  text.split(/(\*[^*\n]+\*|(?<!\w)_[^_\n]+_(?!\w))/g).map((part, i) =>
    i % 2 === 0 ? part : part[0] === '*' ? <strong key={i}>{part.slice(1, -1)}</strong> : <em key={i}>{part.slice(1, -1)}</em>
  );

export default function ChatbotInterface({ userUuid, onClose }: ChatbotInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>(() => [greeting()]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  // The order waiting for an address or a YES. Test orders are never saved, so it lives here.
  const [draft, setDraft] = useState<unknown>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isLoading]);

  const send = async (text: string, file?: File) => {
    const message = text.trim();
    if ((!message && !file) || isLoading) return;

    setIsLoading(true);
    const id = `u${Date.now()}`;

    try {
      const picture = file && await smallJpeg(file);
      setMessages((prev) => [...prev, { id, text: message, image: picture, sender: 'user', timestamp: new Date() }]);
      setInputMessage('');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const response = await authFetch(`${apiUrl}/chat/${encodeURIComponent(userUuid)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          picture: picture?.split(',')[1],
          draft,
          // Recent chat so the bot can follow the conversation (e.g. a YES to confirm an order)
          history: messages
            .filter((m) => m.id !== GREETING_ID && !m.failed)
            .slice(-10)
            .map((m) => ({ role: m.sender === 'user' ? 'customer' : 'assistant', text: [m.saw && `[Picture: ${m.saw}]`, m.text].filter(Boolean).join(' ') })),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) throw new Error(data?.message || `Request failed (${response.status})`);

      setDraft(data.data.draft ?? null);
      const cards: { image_url: string; text: string }[] = data.data.cards || [];
      setMessages((prev) => [
        ...prev.map((m) => (m.id === id && data.data.picture ? { ...m, saw: data.data.picture } : m)),
        {
          id: `b${Date.now()}`,
          text: data.data.message,
          sender: 'bot',
          timestamp: new Date(),
          understood: { intent: data.data.intent, sentiment: data.data.sentiment, complaint: data.data.complaint },
        },
        ...cards.map((card, i) => ({ id: `p${Date.now()}-${i}`, text: card.text, image: card.image_url, sender: 'bot' as const, timestamp: new Date() })),
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e${Date.now()}`,
          text: error instanceof Error ? error.message : 'Something went wrong. Please try again.',
          sender: 'bot',
          timestamp: new Date(),
          failed: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const started = messages.length > 1;

  return (
    <div className="card flex flex-col h-[600px] max-h-[75vh] overflow-hidden">
      <div className="px-4 h-14 border-b border-line flex justify-between items-center gap-3 shrink-0">
        <h2 className="font-semibold text-ink">Test chat</h2>
        <div className="flex items-center gap-1">
          {started && (
            <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => { setMessages([greeting()]); setDraft(null); }}>Start over</Button>
          )}
          {onClose && (
            <Button size="icon-sm" variant="ghost" onClick={onClose} aria-label="Close"><X className="w-4 h-4" /></Button>
          )}
        </div>
      </div>

      <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5 bg-canvas" aria-live="polite">
        {messages.map((m) =>
          m.id === GREETING_ID ? (
            <p key={m.id} className="mx-auto max-w-sm text-center text-[13px] text-muted">
              {m.text}
            </p>
          ) : (
            <div key={m.id} className={cn('flex', m.sender === 'user' ? 'justify-end' : 'justify-start')}>
              <div className="max-w-[85%]">
                <div
                  className={cn(
                    'rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap leading-relaxed',
                    m.sender === 'user'
                      ? 'bg-brand-soft text-ink rounded-br-md'
                      : m.failed
                      ? 'bg-danger-soft text-danger-ink rounded-bl-md'
                      : 'bg-surface text-ink rounded-bl-md ring-1 ring-line'
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {m.image && <img src={m.image} alt={m.sender === 'user' ? 'Your picture' : ''} className="block w-full h-44 object-cover rounded-lg mt-1 mb-2 bg-subtle" />}
                  {formatted(m.text)}
                  <span className="block text-right text-xs text-muted mt-0.5">
                    {m.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                {m.understood?.intent && (
                  <div className="flex flex-wrap gap-1 mt-1.5" aria-label="What the bot understood">
                    {!m.understood.complaint && <Badge>{INTENT_LABEL[m.understood.intent] || m.understood.intent}</Badge>}
                    {m.understood.sentiment && m.understood.sentiment !== 'neutral' && (
                      <Badge tone={m.understood.sentiment === 'negative' ? 'danger' : 'ok'}>
                        {m.understood.sentiment === 'negative' ? 'Unhappy' : 'Happy'}
                      </Badge>
                    )}
                    {m.understood.complaint && (
                      <Badge tone="warn">
                        Complaint: {(m.understood.complaint.category || 'other').replace(/_/g, ' ')}
                        {m.understood.complaint.needs_human ? ' · goes to a person' : ''}
                      </Badge>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {isLoading && (
          <div className="flex justify-start" role="status" aria-label="The bot is typing">
            <div className="bg-surface ring-1 ring-line rounded-2xl rounded-bl-md px-3.5 py-3 flex gap-1">
              {[0, 150, 300].map((d) => (
                <span key={d} className="w-1.5 h-1.5 bg-faint rounded-full animate-pulse" style={{ animationDelay: `${d}ms` }} />
              ))}
            </div>
          </div>
        )}
      </div>

      {!started && (
        <div className="px-4 py-3 border-t border-line">
          <p className="text-[13px] text-muted mb-2">Try one of these</p>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="tap px-3 h-8 rounded-lg border border-line-strong text-[13px] text-ink hover:bg-subtle transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      <form
        className="p-3 border-t border-line flex gap-2 shrink-0"
        onSubmit={(e) => {
          e.preventDefault();
          send(inputMessage);
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ''; // so the same picture can be chosen again
            if (file) send(inputMessage, file);
          }}
        />
        <Button variant="ghost" size="icon" icon={ImageIcon} className="h-10 w-10 shrink-0" disabled={isLoading} onClick={() => fileRef.current?.click()} aria-label="Send a picture" title="Send a picture" />
        <label htmlFor="test-chat-input" className="sr-only">Message</label>
        <Input
          id="test-chat-input"
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          placeholder="Write as a customer…"
          disabled={isLoading}
          autoComplete="off"
          className="h-10"
        />
        <Button type="submit" variant="primary" size="icon" className="h-10 w-10 shrink-0" disabled={isLoading || !inputMessage.trim()} aria-label="Send">
          <Send className="w-[18px] h-[18px]" />
        </Button>
      </form>
    </div>
  );
}
