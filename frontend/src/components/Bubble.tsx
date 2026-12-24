import type { ReactNode } from 'react';

/** A chat message as the shop sees it: customers on the left, the bot on the right. */
export default function Bubble({ from, children }: { from: 'customer' | 'bot'; children: ReactNode }) {
  const bot = from === 'bot';
  return (
    <div className={`scroll-arrive ${bot ? 'origin-right' : 'origin-left'} w-fit max-w-[88%] rounded-2xl px-3.5 py-2 text-[15px] leading-[22px] ${bot ? 'ml-auto rounded-br-md bg-brand-soft' : 'rounded-bl-md bg-surface ring-1 ring-line'}`}>
      <p className={`text-xs leading-[18px] font-semibold ${bot ? 'text-brand-ink' : 'text-muted'}`}>{bot ? 'Bot' : 'Customer'}</p>
      <p className="text-ink">{children}</p>
    </div>
  );
}
