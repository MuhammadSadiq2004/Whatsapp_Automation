'use client'

import { useState, type ReactNode } from 'react';
import Bubble from './Bubble';
import { Check, CreditCard, Hand, Megaphone, Mic, Play } from './Icons';
import PlusMinus from './PlusMinus';
import Slip, { SlipHead } from './Slip';
import { cn } from './ui';

/** What different customers write, and what the shop ends up with. All examples are made up. */
const CASES: { key: string; title: string; text: string; paper: string; icon: (props: { className?: string }) => ReactNode; example: ReactNode }[] = [
  {
    key: 'refund', title: 'Someone wants a refund', paper: 'paper-pink', icon: Hand,
    text: 'Refunds, payment problems and anyone who asks for a person go to your Inbox. The bot stays quiet in that chat until you hand it back.',
    example: (
      <Scene
        chat={<>
          <Bubble from="customer">I was charged twice. I want a refund.</Bubble>
          <Bubble from="bot">I’m sorry about that. I’ve passed this to our team and a person will reply here.</Bubble>
        </>}
        place="In your Inbox"
      >
        <Slip paper="pink">
          <SlipHead title="Payment / refund" stamp="Needs you" />
          <p className="mt-3 text-[15px] leading-[22px] text-balance">Charged twice and wants a refund. The bot is paused in this chat.</p>
        </Slip>
      </Scene>
    ),
  },
  {
    key: 'voice', title: 'Someone sends a voice message', paper: 'paper-white', icon: Mic,
    text: 'AI writes the message down, also in Urdu, and the bot answers it like any other. If the recording isn’t clear, the bot asks the customer to send it again or type it.',
    example: (
      <Scene
        chat={<>
          <Bubble from="customer"><VoiceNote />“Enamel mug kitne ka hai?”</Bubble>
          <Bubble from="bot">Enamel Mug Rs. 700 ka hai, aur stock mein hai.</Bubble>
        </>}
        place="In your Inbox"
      >
        <Slip paper="white">
          <SlipHead title="Voice message" stamp="Answered" />
          <p className="mt-3 text-[15px] leading-[22px] text-balance">You can read what the customer said, and what the bot replied.</p>
        </Slip>
      </Scene>
    ),
  },
  {
    key: 'paid', title: 'Someone has already paid', paper: 'paper-pink', icon: CreditCard,
    text: 'After an order, the bot can send your Easypaisa, JazzCash or bank details and ask for a screenshot. It never marks an order as paid. You do, once you see the money.',
    example: (
      <Scene
        chat={<>
          <Bubble from="customer"><PaymentPicture />Payment sent</Bubble>
          <Bubble from="bot">Thank you! We have your picture for order 7F3A21C9. Our team will check the payment and tell you here.</Bubble>
        </>}
        place="On your Orders page"
      >
        <Slip paper="pink">
          <SlipHead title="Payment of Rs. 3,000" stamp="To check" />
          <p className="mt-3 text-[15px] leading-[22px] text-balance">Look in your own account first, then choose “Payment received” or “Not received”.</p>
        </Slip>
      </Scene>
    ),
  },
  {
    key: 'stop', title: 'Someone has had enough offers', paper: 'paper-blue', icon: Megaphone,
    text: 'Campaigns use templates Meta has approved and go to subscribed contacts. A customer who replies STOP is left out from then on.',
    example: (
      <Scene
        chat={<>
          <Bubble from="bot">Hi Ayesha, our winter sale starts on Friday. Reply STOP to unsubscribe.</Bubble>
          <Bubble from="customer">STOP</Bubble>
        </>}
        place="In your Contacts"
      >
        <Slip paper="blue">
          <SlipHead title="Ayesha" stamp="Unsubscribed" />
          <p className="mt-3 text-[15px] leading-[22px] text-balance">Gets no more campaigns, and can still write to you.</p>
        </Slip>
      </Scene>
    ),
  },
];

/** A recording as WhatsApp shows it: a play button, the sound wave and the length. */
function VoiceNote() {
  return (
    <span className="my-1 flex items-center gap-2.5 text-muted" role="img" aria-label="Voice message, 3 seconds">
      <Play className="w-6 h-6 shrink-0 text-brand" />
      <svg viewBox="0 0 110 20" className="w-[110px] h-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        {[4, 8, 14, 9, 16, 11, 5, 8, 15, 18, 12, 7, 10, 16, 13, 6, 9, 14, 8, 4].map((h, i) => (
          <line key={i} x1={3 + i * 5.4} x2={3 + i * 5.4} y1={10 - h / 2} y2={10 + h / 2} />
        ))}
      </svg>
      <span className="text-[13px] tabular-nums">0:03</span>
    </span>
  );
}

/** The screenshot of a payment, small, as it looks in a chat. */
function PaymentPicture() {
  return (
    <span className="paper-white my-1.5 flex w-44 items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5 text-ink" role="img" aria-label="Picture of a payment of Rs. 3,000">
      <Check className="w-5 h-5 shrink-0 text-brand" />
      <span>
        <span className="block text-xs leading-4 text-muted">Money sent</span>
        <span className="block font-semibold">Rs. 3,000</span>
      </span>
    </span>
  );
}

function Scene({ chat, place, children }: { chat: ReactNode; place: string; children: ReactNode }) {
  return (
    <div className="animate-in">
      <div className="space-y-2.5">{chat}</div>
      <p className="mt-8 mb-3 text-sm font-medium text-muted">{place}</p>
      <div className="slip-lift max-w-[360px] rotate-1">{children}</div>
    </div>
  );
}

const ChatOutcomes = () => {
  // One case is always open, so the example always belongs to a row
  const [picked, setPicked] = useState(CASES[0].key);
  const current = CASES.find((c) => c.key === picked)!;

  return (
    <section className="bg-surface">
      <div className="page section-y">
        <h2 className="display-section">Not every chat is an order</h2>
        <div className="mt-8 lg:mt-12 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-start">
          <ul className="border-t border-line">
            {CASES.map((c) => {
              const active = c.key === picked;
              return (
                <li key={c.key} className="relative border-b border-line">
                  {/* The open case is tinted in the color of the slip it leads to */}
                  <span aria-hidden="true" className={cn(c.paper, 'absolute inset-0 transition-opacity duration-200', active ? 'opacity-45 dark:opacity-15' : 'opacity-0')}>
                    <span className="block h-full bg-subtle" />
                  </span>
                  <button
                    type="button"
                    aria-expanded={active}
                    aria-disabled={active}
                    aria-controls={`case-${c.key} chat-example`}
                    onClick={() => setPicked(c.key)}
                    className={cn('group relative w-full flex items-center gap-4 px-4 py-5 text-left text-lg lg:text-xl font-semibold transition-colors duration-200 focus-visible:-outline-offset-2', active ? 'text-ink' : 'text-muted hover:text-ink')}
                  >
                    <span className={cn(c.paper, 'shrink-0')} aria-hidden="true">
                      <span className="flex h-9 w-9 items-center justify-center rounded-md bg-surface text-ink ring-1 ring-line-strong"><c.icon className="w-5 h-5" /></span>
                    </span>
                    <span className="flex-1">{c.title}</span>
                    {/* The open row can't be closed, only another one opened */}
                    <span className={cn('transition-opacity duration-200', active && 'opacity-0')}><PlusMinus /></span>
                  </button>
                  <div id={`case-${c.key}`} className={cn('relative grid transition-[grid-template-rows,visibility] duration-200', active ? 'grid-rows-[1fr] visible' : 'grid-rows-[0fr] invisible')}>
                    <div className="overflow-hidden">
                      <p className="pl-[68px] pr-6 pb-6 pt-0.5 max-w-[560px] text-muted text-pretty">{c.text}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div id="chat-example" aria-live="polite" className="rounded-xl border border-line bg-canvas p-5 sm:p-8 min-h-[24.5rem] lg:min-h-[30.5rem]">
            <div key={current.key}>{current.example}</div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ChatOutcomes;
