'use client'

import type { ReactNode } from 'react';
import { motion, type Variants } from 'framer-motion';
import { ChevronLeft, Phone, ShoppingBag, Video } from './Icons';
import { cn } from './ui';

// The customer's phone: their messages are green on the right, the shop's bot is on the left.
// A made-up chat that follows the bot's real order flow: answer, priced summary, YES, order placed.
const CHAT: { from: 'customer' | 'shop'; time: string; text: string; body?: ReactNode }[] = [
  { from: 'customer', time: '4:12 PM', text: 'Hi, do you have the classic tee in navy?' },
  { from: 'shop', time: '4:12 PM', text: 'Yes, navy is in stock in S to XL. It’s Rs. 1,500.' },
  { from: 'customer', time: '4:13 PM', text: '2 in large please' },
  {
    from: 'shop', time: '4:13 PM', text: 'order',
    body: <>🛒 Here’s your order:{'\n'}2 × Classic Tee, navy, L{'\n'}Total: Rs. 3,000{'\n\n'}Reply <strong>YES</strong> to confirm.</>,
  },
  { from: 'customer', time: '4:14 PM', text: 'YES' },
  { from: 'shop', time: '4:14 PM', text: '✅ Order placed! Your order number is 7F3A21C9.' },
];

const list: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.35, delayChildren: 0.2 } } };
const item: Variants = { hidden: { opacity: 0, y: 8 }, shown: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } } };

// WhatsApp's own colors, not our theme's, so they are written out here
const IN = 'bg-white dark:bg-[#202C33]';
const OUT = 'bg-[#D9FDD3] dark:bg-[#005C4B]';

const Stroke = ({ className = 'w-6 h-6', children }: { className?: string; children: ReactNode }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);

const ReadTicks = () => (
  <svg className="w-4 h-[11px] text-[#027EB5] dark:text-[#53BDEB]" viewBox="0 0 16 11" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M1 6l3 3 6.5-7.5M7.5 8.5l.5.5 6.5-7.5" />
  </svg>
);

/** Faint shop doodles behind the messages, like a WhatsApp wallpaper. */
const Wallpaper = () => (
  <svg className="absolute inset-0 w-full h-full text-[#54656F] opacity-[0.13] dark:text-white dark:opacity-[0.05]" aria-hidden="true">
    <defs>
      <pattern id="wa-doodles" width="120" height="120" patternUnits="userSpaceOnUse">
        <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 16h16l2 16H10zM16 16a4 4 0 018 0" />
          <path d="M58 12l6-4 4 3 4-3 6 4-3 6-2-1v13H63V17l-2 1z" />
          <path d="M100 14c-3-5-10-1-6 4l6 6 6-6c4-5-3-9-6-4z" />
          <path d="M14 62h18v12H22l-5 5v-5h-3z" />
          <circle cx="66" cy="64" r="9" /><path d="M62 66a5 5 0 008 0M63 61v.5M69 61v.5" />
          <path d="M94 56h12v20H94zM98 72h4" />
          <path d="M12 98h14v10H12zM26 101h5l3 4v3h-8" /><circle cx="17" cy="110" r="2" /><circle cx="29" cy="110" r="2" />
          <path d="M66 94l2.5 6 6.5.5-5 4 1.5 6.5-5.5-3.5-5.5 3.5 1.5-6.5-5-4 6.5-.5z" />
          <path d="M94 98h12v7a5 5 0 01-5 5h-2a5 5 0 01-5-5zM106 100h2a2.5 2.5 0 010 5h-2" />
          <path d="M44 40h.5M84 42h.5M46 88h.5M84 90h.5" strokeWidth="3" />
        </g>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#wa-doodles)" />
  </svg>
);

/** A picture of a WhatsApp chat for the home page. Nothing in it can be clicked. */
export default function WhatsAppChat() {
  return (
    <motion.figure variants={list} initial="hidden" animate="shown" className="w-full max-w-md mx-auto lg:mr-0">
      <div className="rounded-3xl ring-1 ring-line shadow-pop overflow-hidden text-[#111B21] dark:text-[#E9EDEF] [font-family:-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,Helvetica,Arial,sans-serif]">
        <div className="flex items-center gap-2 pl-1.5 pr-3 h-16 bg-white dark:bg-[#202C33] border-b border-black/5 dark:border-white/5">
          <span className="flex items-center" aria-hidden="true">
            <ChevronLeft className="w-6 h-6" />
            <span className="w-10 h-10 rounded-full bg-[#00A884] text-white flex items-center justify-center"><ShoppingBag className="w-5 h-5" /></span>
          </span>
          <div className="ml-1 min-w-0 leading-tight">
            <p className="font-semibold truncate">Your shop</p>
            <p className="text-[13px] text-[#54656F] dark:text-[#8696A0]">online</p>
          </div>
          <div className="ml-auto flex items-center gap-4 text-[#54656F] dark:text-[#AEBAC1]" aria-hidden="true">
            <Video className="w-[22px] h-[22px]" />
            <Phone className="w-5 h-5" />
            <Stroke className="w-5 h-5"><path d="M12 5v.01M12 12v.01M12 19v.01" strokeWidth="3" /></Stroke>
          </div>
        </div>

        <div className="relative bg-[#EFEAE2] dark:bg-[#0B141A]">
          <Wallpaper />
          <div className="relative px-4 pt-3 pb-2">
            <p className="w-fit mx-auto mb-3 rounded-lg bg-white dark:bg-[#182229] px-3 py-1 text-xs text-[#54656F] dark:text-[#8696A0] shadow-sm">Today</p>
            <ol className="space-y-2">
              {CHAT.map((m) => {
                const mine = m.from === 'customer';
                return (
                  <motion.li key={m.text} variants={item} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                    <div
                      className={cn(
                        'relative max-w-[90%] rounded-lg px-2.5 pt-1.5 pb-2 text-[14.5px] leading-5 shadow-[0_1px_0.5px_rgb(11_20_26/0.13)]',
                        mine ? `${OUT} rounded-tr-none` : `${IN} rounded-tl-none`
                      )}
                    >
                      {/* The little tail in the top corner */}
                      <span aria-hidden="true" className={cn('absolute top-0 w-2 h-3', mine ? `-right-2 ${OUT} [clip-path:polygon(0_0,100%_0,0_100%)]` : `-left-2 ${IN} [clip-path:polygon(0_0,100%_0,100%_100%)]`)} />
                      <p className="whitespace-pre-line break-words">
                        <span className="sr-only">{mine ? 'Customer: ' : 'Shop bot: '}</span>
                        {m.body ?? m.text}
                        {/* Keeps room on the last line for the time */}
                        <span aria-hidden="true" className={cn('inline-block h-1', mine ? 'w-[4.75rem]' : 'w-14')} />
                      </p>
                      <span className="absolute bottom-1 right-2 flex items-center gap-1 text-[11px] leading-[15px] text-[#54656F] dark:text-white/65">
                        {m.time}
                        {mine && <ReadTicks />}
                      </span>
                    </div>
                  </motion.li>
                );
              })}
            </ol>
          </div>

          <div className="relative flex items-center gap-1.5 px-2 pt-2 pb-3" aria-hidden="true">
            <div className="flex-1 flex items-center gap-3 h-11 px-3 rounded-full bg-white dark:bg-[#202C33] text-[#54656F] dark:text-[#8696A0]">
              <Stroke><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5a4.5 4.5 0 007 0M9 9.5v.5M15 9.5v.5" /></Stroke>
              <span className="text-[15px]">Message</span>
              <Stroke className="w-[22px] h-[22px] ml-auto"><path d="M20 11.5l-8.2 8.2a5 5 0 01-7.1-7.1l8.5-8.5a3.3 3.3 0 014.7 4.7l-8.5 8.5a1.7 1.7 0 01-2.4-2.4l7.8-7.8" /></Stroke>
              <Stroke className="w-[22px] h-[22px]"><path d="M4 8h3.5L9 5.5h6L16.5 8H20a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z" /><circle cx="12" cy="13" r="3.5" /></Stroke>
            </div>
            <span className="w-11 h-11 rounded-full bg-[#00A884] text-white flex items-center justify-center">
              <Stroke className="w-[22px] h-[22px]"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3" /></Stroke>
            </span>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-xs text-muted">Example chat</figcaption>
    </motion.figure>
  );
}
