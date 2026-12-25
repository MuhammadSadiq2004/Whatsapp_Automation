'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import Link from 'next/link';
import { CONTACT } from '@/lib/contact';
import { MessageCircle, RefreshCw, Send, X } from './Icons';
import { Button, Input, buttonClass, cn } from './ui';

type Page = 'none' | 'features' | 'pricing' | 'setup_guide' | 'sign_up' | 'log_in' | 'forgot_password';

interface Message {
  from: 'visitor' | 'assistant';
  text: string;
  page?: Page;
  needsPerson?: boolean;
  /** An error, not an answer: shown, but not sent along with the next question */
  failed?: boolean;
}

const LINKS: Record<Exclude<Page, 'none'>, { label: string; href: string }> = {
  features: { label: 'See the features', href: '/features' },
  pricing: { label: 'See the prices', href: '/pricing' },
  setup_guide: { label: 'Open the setup guide', href: '/help' },
  sign_up: { label: 'Create an account', href: '/signup' },
  log_in: { label: 'Log in', href: '/login' },
  forgot_password: { label: 'Reset your password', href: '/forgot-password' },
};

const SUGGESTIONS = ['How much does it cost?', 'How do I connect my number?', 'Kya bot Urdu mein jawab deta hai?'];

// Kept in this tab only, so the chat is still there on the next page
const STORAGE_KEY = 'support-chat';
const SENT_ALONG = 10;

const saved = (): Message[] => {
  try {
    const list = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(list) ? list.filter((m) => typeof m?.text === 'string') : [];
  } catch {
    return [];
  }
};

/** Both the panel and its button only take focus once they are visible, which is after the next paint. */
const focusSoon = (ref: RefObject<HTMLElement | null>) => requestAnimationFrame(() => requestAnimationFrame(() => ref.current?.focus()));

/** Questions about Karoobaat itself, answered by AI, on every page outside the dashboard. */
export default function SupportChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // Goes up with "Start again", so that a late answer doesn't land in the new chat
  const chat = useRef(0);

  useEffect(() => setMessages(saved()), []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy, open]);

  const change = (next: Message[]) => {
    setMessages(next);
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* private window */ }
  };

  const show = () => {
    setOpen(true);
    focusSoon(inputRef);
  };

  const hide = () => {
    setOpen(false);
    focusSoon(buttonRef);
  };

  const startAgain = () => {
    chat.current++;
    setBusy(false);
    change([]);
    inputRef.current?.focus();
  };

  const send = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    const current = chat.current;
    const asked: Message[] = [...messages, { from: 'visitor', text }];
    change(asked);
    setInput('');
    setBusy(true);
    let answer: Message;
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const response = await fetch(`${apiUrl}/support-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: asked.filter((m) => !m.failed).slice(-SENT_ALONG).map((m) => ({ from: m.from, text: m.text })) }),
      });
      const result = await response.json().catch(() => null);
      answer = response.ok && result?.success
        ? { from: 'assistant', text: result.data.reply, page: result.data.page, needsPerson: result.data.needsPerson }
        : { from: 'assistant', text: result?.message || 'The assistant can’t answer right now. Try again, or contact us.', failed: true, needsPerson: true };
    } catch {
      answer = { from: 'assistant', text: 'No connection. Check your internet and try again, or contact us.', failed: true, needsPerson: true };
    }
    if (current !== chat.current) return;
    change([...asked, answer]);
    setBusy(false);
  };

  return (
    <div className="print:hidden" onKeyDown={(e) => { if (e.key === 'Escape' && open) hide(); }}>
      <section
        id="support-chat"
        role="dialog"
        aria-labelledby="support-chat-title"
        inert={!open}
        className={cn('pop-menu origin-bottom-right fixed z-50 inset-x-3 bottom-3 sm:left-auto sm:right-5 sm:bottom-5 sm:w-[23.5rem] h-[min(34rem,calc(100dvh-1.5rem))] flex flex-col overflow-hidden rounded-xl border border-line-strong bg-surface text-ink shadow-xl', open && 'is-open')}
      >
        <header className="flex items-center gap-1 border-b border-line py-2.5 pl-4 pr-2">
          <div className="mr-auto min-w-0">
            <h2 id="support-chat-title" className="text-[15px] font-semibold leading-5">Ask about Karoobaat</h2>
            <p className="text-[13px] leading-[18px] text-muted">Answers are written by AI</p>
          </div>
          {messages.length > 0 && <Button variant="ghost" size="icon" icon={RefreshCw} aria-label="Start again" title="Start again" onClick={startAgain} />}
          <Button variant="ghost" size="icon" icon={X} aria-label="Close chat" title="Close" onClick={hide} />
        </header>

        <div ref={listRef} role="log" aria-label="Chat" aria-busy={busy} tabIndex={0} className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4 text-[15px] leading-[22px] focus-visible:-outline-offset-2">
          <p className="max-w-[88%] w-fit rounded-2xl rounded-bl-md bg-subtle px-3.5 py-2">Hello! Ask about features, prices or setup, in English, Urdu or Roman Urdu.</p>
          {messages.map((m, i) => (
            <div key={i}>
              <p className={cn('w-fit max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2', m.from === 'visitor' ? 'ml-auto rounded-br-md bg-brand-soft' : m.failed ? 'rounded-bl-md bg-danger-soft text-danger-ink' : 'rounded-bl-md bg-subtle')} dir="auto">
                <span className="sr-only">{m.from === 'visitor' ? 'You: ' : 'Assistant: '}</span>{m.text}
              </p>
              {m.from === 'assistant' && (m.needsPerson || (m.page && m.page !== 'none')) && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.page && m.page !== 'none' && LINKS[m.page] && <Link href={LINKS[m.page].href} className={buttonClass('secondary')}>{LINKS[m.page].label}</Link>}
                  {m.needsPerson && CONTACT.map((c) => <a key={c.href} href={c.href} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary')}>{c.label}</a>)}
                </div>
              )}
            </div>
          ))}
          {busy && <p className="w-fit rounded-2xl rounded-bl-md bg-subtle px-3.5 py-2 text-muted">Writing…</p>}
          {messages.length === 0 && (
            <div className="flex flex-col items-start gap-2 pt-1">
              {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => send(s)} className={buttonClass('secondary', 'md', '!whitespace-normal text-left')}>{s}</button>)}
            </div>
          )}
        </div>

        <form className="border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <div className="flex gap-2">
            <Input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} placeholder="Write a question" aria-label="Your question" autoComplete="off" dir="auto" className="flex-1 min-w-0" />
            <Button type="submit" variant="primary" size="icon" icon={Send} aria-label="Send" title="Send" disabled={!input.trim() || busy} />
          </div>
          <p className="mt-2 text-[13px] leading-[18px] text-muted">Don’t share passwords or access tokens. <Link href="/help#contact" className="link">Contact us</Link> or read about <Link href="/privacy" className="link">privacy</Link>.</p>
        </form>
      </section>

      <button
        ref={buttonRef}
        type="button"
        onClick={show}
        aria-expanded={open}
        aria-controls="support-chat"
        className={cn(buttonClass('primary', 'lg'), 'fixed z-40 bottom-4 right-4 sm:bottom-5 sm:right-5 shadow-lg', open && 'invisible')}
      >
        <MessageCircle className="h-5 w-5" />Ask us
      </button>
    </div>
  );
}
