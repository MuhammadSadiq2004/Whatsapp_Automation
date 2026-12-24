'use client'

import { useState, type ReactNode } from 'react';
import Bubble from './Bubble';
import PlusMinus from './PlusMinus';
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
          <p className="mt-3 text-[15px] leading-[22px] text-balance">Charged twice and wants a refund. The bot is paused in this chat.</p>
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
          <p className="mt-3 text-[15px] leading-[22px] text-balance">Rs. 900. Nothing to do: the bot has already answered.</p>
        </Slip>
      </Scene>
    ),
  },
  {
    key: 'browse', title: 'Someone wants to see everything', swatch: 'paper-white',
    text: 'With a long product list, the bot asks what kind of thing they want, then shows those products a few at a time.',
    example: (
      <Scene
        chat={<>
          <Bubble from="customer">Send me your catalog</Bubble>
          <Bubble from="bot">What are you looking for?<span className="block">1. Shirts</span><span className="block">2. Bags</span><span className="block">3. Mugs</span></Bubble>
          <Bubble from="customer">Bags</Bubble>
        </>}
        place="On your Products page"
      >
        <Slip paper="white">
          <SlipHead title="Bags" stamp="3 products" />
          <p className="mt-3 text-[15px] leading-[22px] text-balance">You choose the categories. The bot takes the names and prices from your list.</p>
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
          <p className="mt-3 text-[15px] leading-[22px] text-balance">Gets no more campaigns, and can still write to you.</p>
        </Slip>
      </Scene>
    ),
  },
];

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
  // The example stays on the last case picked, also after its row is closed
  const [picked, setPicked] = useState(CASES[0].key);
  const [expanded, setExpanded] = useState(true);
  const current = CASES.find((c) => c.key === picked)!;

  return (
    <section className="bg-surface">
      <div className="page section-y">
        <h2 className="display-section">Not every chat is an order</h2>
        <div className="mt-8 lg:mt-12 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16 items-start">
          <ul className="border-t border-line">
            {CASES.map((c) => {
              const active = expanded && c.key === picked;
              return (
                <li key={c.key} className="relative border-b border-line">
                  {/* The open case is tinted in the color of the slip it leads to */}
                  <span aria-hidden="true" className={cn(c.swatch, 'absolute inset-0 transition-opacity duration-200', active ? 'opacity-45 dark:opacity-15' : 'opacity-0')}>
                    <span className="block h-full bg-subtle" />
                  </span>
                  <button
                    type="button"
                    aria-expanded={active}
                    aria-controls={`case-${c.key} chat-example`}
                    onClick={() => { setPicked(c.key); setExpanded(!active); }}
                    className={cn('group relative w-full flex items-center gap-4 px-4 py-5 text-left text-lg lg:text-xl font-semibold transition-colors duration-200 focus-visible:-outline-offset-2', active ? 'text-ink' : 'text-muted hover:text-ink')}
                  >
                    <span className={cn(c.swatch, 'shrink-0')} aria-hidden="true">
                      <span className={cn('block w-5 h-[26px] rounded-sm bg-surface ring-1 ring-line-strong transition-transform duration-200', active && '-rotate-12')} />
                    </span>
                    <span className="flex-1">{c.title}</span>
                    <PlusMinus />
                  </button>
                  <div id={`case-${c.key}`} className={cn('relative grid transition-[grid-template-rows,visibility] duration-200', active ? 'grid-rows-[1fr] visible' : 'grid-rows-[0fr] invisible')}>
                    <div className="overflow-hidden">
                      <p className="pl-[52px] pr-6 pb-6 pt-0.5 max-w-[560px] text-muted text-pretty">{c.text}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div id="chat-example" aria-live="polite" className="rounded-xl border border-line bg-canvas p-5 sm:p-8 min-h-[24.5rem]">
            <div key={current.key}>{current.example}</div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ChatOutcomes;
