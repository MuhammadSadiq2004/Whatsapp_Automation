import type { ReactNode } from 'react';
import { Plus, Send, ShoppingBag } from './Icons';

// The customer's phone: their messages are green on the right, the shop's bot is on the left.
// A made-up chat that follows the bot's real order flow: answer, priced summary, YES, order placed.
const CHAT: { from: 'customer' | 'shop'; time: string; text: string; body?: ReactNode }[] = [
  { from: 'customer', time: '4:12 PM', text: 'Hi, do you have the classic tee in navy?' },
  { from: 'shop', time: '4:12 PM', text: 'Yes, navy is in stock in S to XL. It’s Rs.\u00a01,500.' },
  { from: 'customer', time: '4:13 PM', text: '2 in large please' },
  {
    from: 'shop', time: '4:13 PM', text: 'order',
    body: <>🛒 Here’s your order:{'\n'}2 × Classic Tee, navy, L{'\n'}Total: Rs. 3,000{'\n\n'}Reply <strong>YES</strong> to confirm.</>,
  },
  { from: 'customer', time: '4:14 PM', text: 'YES' },
  { from: 'shop', time: '4:14 PM', text: '✅ Order placed! Your order number is 7F3A21C9.' },
];

// WhatsApp's own colors, not our theme's, so they are written out here
const IN = 'bg-white dark:bg-[#202C33]';
const OUT = 'bg-[#D9FDD3] dark:bg-[#005C4B]';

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
    <div className="rounded-2xl ring-1 ring-black/10 shadow-pop overflow-hidden text-[#111B21] dark:text-[#E9EDEF] [font-family:-apple-system,BlinkMacSystemFont,'Segoe_UI',Roboto,Helvetica,Arial,sans-serif]">
      <div className="flex items-center gap-3 px-4 sm:px-6 h-16 sm:h-[72px] bg-white dark:bg-[#202C33]">
        <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#00806A] text-white flex items-center justify-center" aria-hidden="true"><ShoppingBag className="w-5 h-5" /></span>
        <div className="leading-tight">
          <p className="font-semibold text-lg leading-6">Your shop</p>
          <p className="text-sm text-[#54656F] dark:text-[#8696A0]">online</p>
        </div>
      </div>

      <div className="relative bg-[#EFEAE2] dark:bg-[#0B141A]">
        <Wallpaper />
        <ol className="relative px-4 sm:px-6 pt-6 pb-24 space-y-3">
          {CHAT.map((m) => {
            const mine = m.from === 'customer';
            return (
              <li key={m.text} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`relative max-w-[88%] rounded-lg px-3 pt-2 pb-2.5 text-base sm:text-[17px] leading-6 shadow-[0_1px_0.5px_rgb(11_20_26/0.13)] ${mine ? `${OUT} rounded-tr-none` : `${IN} rounded-tl-none`}`}>
                  {/* The little tail in the top corner */}
                  <span aria-hidden="true" className={`absolute top-0 w-2 h-3 ${mine ? `-right-2 ${OUT} [clip-path:polygon(0_0,100%_0,0_100%)]` : `-left-2 ${IN} [clip-path:polygon(0_0,100%_0,100%_100%)]`}`} />
                  <p className="whitespace-pre-line break-words">
                    <span className="sr-only">{mine ? 'Customer: ' : 'Shop bot: '}</span>
                    {m.body ?? m.text}
                    {/* Keeps room on the last line for the time */}
                    <span aria-hidden="true" className={`inline-block h-1 ${mine ? 'w-24' : 'w-[4.5rem]'}`} />
                  </p>
                  <span className="absolute bottom-1.5 right-2.5 flex items-center gap-1 text-[13px] leading-[15px] text-[#54656F] dark:text-white/80">
                    {m.time}
                    {mine && <ReadTicks />}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="relative flex items-center gap-3 px-4 sm:px-6 h-16 bg-[#F0F2F5] dark:bg-[#202C33] text-[#54656F] dark:text-[#8696A0]" aria-hidden="true">
          <Plus className="w-6 h-6 shrink-0" />
          <span className="flex-1 h-10 rounded-lg bg-white dark:bg-[#2A3942] dark:text-[#AEBAC1] flex items-center px-4">Message</span>
          <Send className="w-6 h-6 shrink-0" />
        </div>
      </div>
    </div>
  );
}
