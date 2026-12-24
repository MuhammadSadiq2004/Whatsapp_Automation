'use client'

import { useState, type ReactNode } from 'react';
import Bubble from './Bubble';
import Slip, { SlipHead } from './Slip';
import { cn } from './ui';

/** What different customers write, and what the shop ends up with. All examples are made up. */
const CASES: { key: string; title: string; text: string; swatch: string; example: ReactNode }[] = [
  {
    key: 'refund', title: 'Someone wants a refund', swatch: 'paper-pink',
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
          <p className="mt-3 text-[15px]">Charged twice and wants a refund. The bot is paused in this chat.</p>
        </Slip>
      </Scene>
    ),
  },
  {
    key: 'stock', title: 'Someone asks what’s in stock', swatch: 'paper-white',
    text: 'Prices and stock come from your Products page, delivery times and policies from the files you upload. When the answer isn’t there, the bot is told to say so.',
    example: (
      <Scene
        chat={<>
          <Bubble from="customer">Is the canvas tote available?</Bubble>
          <Bubble from="bot">Sorry, the Canvas Tote is sold out right now.</Bubble>
        </>}
        place="On your Products page"
      >
        <Slip paper="white">
          <SlipHead title="Canvas Tote" stamp="Out of stock" />
          <p className="mt-3 text-[15px]">Rs. 900. Nothing to do: the bot has already answered.</p>
        </Slip>
      </Scene>
    ),
  },
  {
    key: 'stop', title: 'Someone has had enough offers', swatch: 'paper-blue',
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
          <p className="mt-3 text-[15px]">Gets no more campaigns, and can still write to you.</p>
        </Slip>
      </Scene>
    ),
  },
];

function Scene({ chat, place, children }: { chat: ReactNode; place: string; children: ReactNode }) {
  return (
    <div className="animate-in">
      <div className="space-y-2.5">{chat}</div>
      <p className="mt-9 mb-3 text-sm font-medium text-muted">{place}</p>
      <div className="max-w-sm rotate-1">{children}</div>
    </div>
  );
}

const ChatOutcomes = () => {
  const [open, setOpen] = useState(CASES[0].key);
  const current = CASES.find((c) => c.key === open)!;

  return (
    <section className="bg-surface">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-16 lg:pt-44 lg:pb-28">
        <h2 className="display text-4xl md:text-5xl max-w-2xl">Not every chat is an order</h2>
        <div className="mt-10 lg:mt-14 grid lg:grid-cols-2 gap-10 lg:gap-16">
          <ul className="border-t border-line-strong">
            {CASES.map((c) => {
              const active = c.key === open;
              return (
                <li key={c.key} className="border-b border-line-strong">
                  <button
                    type="button"
                    aria-pressed={active}
                    aria-controls="chat-example"
                    onClick={() => setOpen(c.key)}
                    className={cn('w-full flex items-center gap-4 py-5 text-left text-xl sm:text-2xl font-semibold transition-colors', active ? 'text-ink' : 'text-muted hover:text-ink')}
                  >
                    <span className={cn(c.swatch, 'shrink-0')} aria-hidden="true">
                      <span className={cn('block w-5 h-7 rounded-sm bg-surface ring-1 ring-line-strong transition-transform', active && '-rotate-12')} />
                    </span>
                    {c.title}
                  </button>
                  {active && <p className="animate-in pl-9 pb-6 -mt-1 text-muted max-w-md text-pretty">{c.text}</p>}
                </li>
              );
            })}
          </ul>
          <div id="chat-example" aria-live="polite" className="rounded-2xl bg-canvas p-5 sm:p-8 min-h-[26rem]">
            <div key={current.key}>{current.example}</div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ChatOutcomes;
