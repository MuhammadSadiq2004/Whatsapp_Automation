'use client';

import { useState, useRef, useEffect } from 'react';
import { authFetch } from '@/lib/auth';
import { Bot, RefreshCw, Send, X } from '@/components/Icons';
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
  text: 'Write as if you were a customer. Nothing here is sent on WhatsApp, and no orders are saved.',
  sender: 'bot',
  timestamp: new Date(),
});

const SUGGESTIONS = ['What do you sell?', 'How long does delivery take?', 'I want to order 2 of your best seller', 'My parcel arrived damaged'];

// Matches botService INTENTS
const INTENT_LABEL: Record<string, string> = {
  question: 'Question',
  order: 'Wants to order',
  confirm_order: 'Confirmed order',
  cancel_order: 'Cancelled order',
  complaint: 'Complaint',
  human_request: 'Asked for a person',
  greeting: 'Greeting',
  other: 'Other',
};

export default function ChatbotInterface({ userUuid, onClose }: ChatbotInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>(() => [greeting()]);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isLoading]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || isLoading) return;

    const userMessage: Message = { id: `u${Date.now()}`, text: message, sender: 'user', timestamp: new Date() };
    setMessages((prev) => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const response = await authFetch(`${apiUrl}/chat/${encodeURIComponent(userUuid)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          // Recent chat so the bot can follow the conversation (e.g. a YES to confirm an order)
          history: messages
            .filter((m) => m.id !== GREETING_ID && !m.failed)
            .slice(-10)
            .map((m) => ({ role: m.sender === 'user' ? 'customer' : 'assistant', text: m.text })),
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) throw new Error(data?.message || `Request failed (${response.status})`);

      setMessages((prev) => [
        ...prev,
        {
          id: `b${Date.now()}`,
          text: data.data.message,
          sender: 'bot',
          timestamp: new Date(),
          understood: { intent: data.data.intent, sentiment: data.data.sentiment, complaint: data.data.complaint },
        },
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
        <div className="flex items-center gap-3 min-w-0">
          <span className="relative w-9 h-9 bg-brand rounded-full flex items-center justify-center shrink-0">
            <Bot className="w-[18px] h-[18px] text-white" />
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-ok ring-2 ring-surface" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink leading-tight">Test chat</p>
            <p className="text-xs text-muted truncate">{isLoading ? 'typing…' : 'Practice mode: nothing is sent or saved'}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {started && (
            <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => setMessages([greeting()])}>Start over</Button>
          )}
          {onClose && (
            <Button size="icon-sm" variant="ghost" onClick={onClose} aria-label="Close"><X className="w-4 h-4" /></Button>
          )}
        </div>
      </div>

      <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5 bg-canvas/60" aria-live="polite">
        {messages.map((m) =>
          m.id === GREETING_ID ? (
            <p key={m.id} className="mx-auto max-w-sm text-center text-xs text-muted bg-surface ring-1 ring-line rounded-lg px-3 py-2">
              {m.text}
            </p>
          ) : (
            <div key={m.id} className={cn('flex', m.sender === 'user' ? 'justify-end' : 'justify-start')}>
              <div className="max-w-[85%]">
                <div
                  className={cn(
                    'rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap leading-relaxed shadow-sm',
                    m.sender === 'user'
                      ? 'bg-brand-soft text-ink rounded-br-md ring-1 ring-brand/15'
                      : m.failed
                      ? 'bg-danger-soft text-danger-ink rounded-bl-md ring-1 ring-danger/20'
                      : 'bg-surface text-ink rounded-bl-md ring-1 ring-line'
                  )}
                >
                  {m.text}
                  <span className="block text-right text-[10.5px] text-faint mt-0.5">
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
                <span key={d} className="w-1.5 h-1.5 bg-faint rounded-full animate-bounce" style={{ animationDelay: `${d}ms` }} />
              ))}
            </div>
          </div>
        )}
      </div>

      {!started && (
        <div className="px-4 py-3 border-t border-line">
          <p className="text-[11px] font-medium text-faint mb-2">Try one of these</p>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="px-3 h-7 rounded-full ring-1 ring-inset ring-line text-xs text-ink hover:ring-brand hover:bg-brand-soft/50 transition-colors"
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
