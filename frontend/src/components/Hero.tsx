'use client'

import { motion, type Variants } from 'framer-motion';
import { Bot, Check, ShoppingBag } from './Icons';
import { Badge, ButtonLink, cn } from './ui';

// A made-up chat that follows the bot's real order flow: answer, priced summary, YES, order.
const CHAT: { from: 'customer' | 'bot'; text: string }[] = [
  { from: 'customer', text: 'Hi, do you have the classic tee in navy?' },
  { from: 'bot', text: 'Yes, navy is in stock in S to XL. It’s Rs. 1,500.' },
  { from: 'customer', text: '2 in large please' },
  { from: 'bot', text: '2 × Classic Tee, navy, L\nTotal: Rs. 3,000\n\nReply YES to confirm.' },
  { from: 'customer', text: 'YES' },
];

const list: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.35, delayChildren: 0.2 } } };
const item: Variants = { hidden: { opacity: 0, y: 8 }, shown: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } } };

/** The product in one picture: a chat on the left becomes an order on the right. */
function ChatToOrder() {
  return (
    <motion.figure variants={list} initial="hidden" animate="shown" className="relative w-full max-w-md mx-auto lg:mr-0">
      <div className="rounded-2xl bg-surface ring-1 ring-line shadow-pop overflow-hidden">
        <div className="flex items-center gap-3 px-4 h-14 border-b border-line">
          <span className="w-8 h-8 rounded-full bg-brand text-white flex items-center justify-center"><Bot className="w-4 h-4" /></span>
          <span className="text-sm font-semibold text-ink">Your shop</span>
          <span className="ml-auto text-xs text-muted">Bot is replying</span>
        </div>
        <ol className="bg-canvas px-4 pt-4 pb-20 space-y-2">
          {CHAT.map((m) => (
            <motion.li key={m.text} variants={item} className={cn('flex', m.from === 'bot' ? 'justify-end' : 'justify-start')}>
              <p
                className={cn(
                  'max-w-[80%] rounded-2xl px-3.5 py-2 text-sm text-ink whitespace-pre-line ring-1',
                  m.from === 'bot' ? 'bg-brand-soft ring-brand/15 rounded-br-md' : 'bg-surface ring-line rounded-bl-md'
                )}
              >
                <span className="sr-only">{m.from === 'bot' ? 'Bot: ' : 'Customer: '}</span>
                {m.text}
              </p>
            </motion.li>
          ))}
        </ol>
      </div>

      <motion.div variants={item} className="absolute left-4 right-4 sm:left-auto sm:-right-6 sm:w-80 -bottom-8 rounded-xl bg-surface ring-1 ring-line shadow-pop p-4">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-brand-ink" />
          <span className="text-sm font-semibold text-ink">New order</span>
          <Badge tone="ok" className="ml-auto"><Check className="w-3 h-3" /> Confirmed by customer</Badge>
        </div>
        <div className="flex items-baseline justify-between gap-3 mt-3">
          <span className="text-sm text-muted">2 × Classic Tee, navy, L</span>
          <span className="text-lg font-semibold text-ink tabular-nums whitespace-nowrap">Rs. 3,000</span>
        </div>
      </motion.div>

      <figcaption className="absolute -bottom-16 inset-x-0 text-center text-xs text-muted">Example chat</figcaption>
    </motion.figure>
  );
}

const Hero = () => (
  <section className="bg-canvas overflow-x-clip">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-28 lg:pt-36 lg:pb-32 grid lg:grid-cols-[1.1fr_1fr] gap-14 lg:gap-16 items-center">
      <div className="text-center lg:text-left">
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-ink text-balance leading-[1.08]">
          Turn WhatsApp chats into <span className="text-brand-ink">orders</span>
        </h1>
        <p className="text-lg text-muted mt-5 max-w-xl mx-auto lg:mx-0 text-pretty">
          A bot that answers customers from your own products and policies, takes their orders, and calls you in when someone needs a person.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start mt-8">
          <ButtonLink href="/signup" variant="primary" size="lg">Create an account</ButtonLink>
          <ButtonLink href="#how-it-works" size="lg">See how it works</ButtonLink>
        </div>
        <p className="text-sm text-muted mt-5">Works with WhatsApp&apos;s official Cloud API.</p>
      </div>
      <ChatToOrder />
    </div>
  </section>
);

export default Hero;
