'use client'

import { useState, type ReactNode } from 'react';
import { ChevronDown } from './Icons';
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
          <p className="mt-4 text-[17px] leading-6">Charged twice and wants a refund. The bot is paused in this chat.</p>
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
          <p className="mt-4 text-[17px] leading-6">Rs. 900. Nothing to do: the bot has already answered.</p>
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
          <p className="mt-4 text-[17px] leading-6">Gets no more campaigns, and can still write to you.</p>
        </Slip>
      </Scene>
    ),
  },
];

function Scene({ chat, place, children }: { chat: ReactNode; place: string; children: ReactNode }) {
  return (
    <div className="animate-in flex flex-col h-full">
      <div className="space-y-4">{chat}</div>
      <div className="mt-auto pt-10">
        <p className="mb-4 font-semibold text-ink">{place}</p>
        <div className="max-w-md rotate-1 [&_.slip]:px-6 [&_.slip]:pt-5 [&_.slip]:pb-8">{children}</div>
      </div>
    </div>
  );
}

const ChatOutcomes = () => {
  const [open, setOpen] = useState(CASES[0].key);
  const current = CASES.find((c) => c.key === open)!;

  return (
    <section className="bg-canvas">
      <div className="page pt-16 pb-16 md:pb-24 lg:pt-60 lg:pb-32">
        <h2 className="display text-4xl md:text-6xl max-w-3xl">Not every chat is an order</h2>
        <div className="mt-10 lg:mt-16 grid lg:grid-cols-2 gap-8 lg:gap-16">
          {/* The open case lies on the same color of paper as the slip it leads to */}
          <ul className="space-y-2">
            {CASES.map((c) => {
              const active = c.key === open;
              return (
                <li key={c.key} className={c.swatch}>
                  <div className={cn('rounded-xl transition-colors duration-200', active ? 'bg-surface text-ink shadow-[0_1px_3px_rgb(19_29_24/0.18)]' : 'hover:bg-ink/5')}>
                    <button
                      type="button"
                      aria-expanded={active}
                      aria-controls="chat-example"
                      onClick={() => setOpen(c.key)}
                      className={cn('w-full flex items-center gap-4 px-4 sm:px-6 py-5 sm:py-6 text-left text-xl sm:text-[1.75rem] sm:leading-9 font-semibold rounded-xl', !active && '[color:rgb(var(--page-ink))]')}
                    >
                      <span aria-hidden="true" className={cn('shrink-0 block w-6 h-8 rounded-sm ring-1 ring-line-strong transition-transform duration-200', active ? '-rotate-12 bg-ink' : 'bg-surface')} />
                      <span className="flex-1">{c.title}</span>
                      <ChevronDown className={cn('w-6 h-6 shrink-0 transition-transform duration-200', active && 'rotate-180')} />
                    </button>
                    {active && <p className="animate-in pl-14 sm:pl-16 pr-6 pb-6 sm:pb-8 text-[17px] leading-7 text-pretty max-w-lg">{c.text}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
          <div id="chat-example" aria-live="polite" className="rounded-xl border border-line bg-surface p-5 sm:p-10 min-h-[30rem]">
            <div key={current.key} className="h-full">{current.example}</div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ChatOutcomes;
