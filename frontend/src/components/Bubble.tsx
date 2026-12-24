import type { ReactNode } from 'react';

/** A chat message as the shop sees it: customers on the left, the bot on the right. */
export default function Bubble({ from, children }: { from: 'customer' | 'bot'; children: ReactNode }) {
  const bot = from === 'bot';
  return (
    <div className={`w-fit max-w-[88%] rounded-2xl px-4 py-2.5 text-[17px] leading-6 ${bot ? 'ml-auto rounded-br-md bg-brand-soft' : 'rounded-bl-md bg-surface ring-1 ring-line'}`}>
      <p className={`text-[13px] leading-5 font-semibold ${bot ? 'text-brand-ink' : 'text-muted'}`}>{bot ? 'Bot' : 'Customer'}</p>
      <p className="text-ink">{children}</p>
    </div>
  );
}
