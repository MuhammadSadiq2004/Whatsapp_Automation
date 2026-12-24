import type { ReactNode } from 'react';

export type Paper = 'yellow' | 'pink' | 'blue' | 'white';

// Written out in full so Tailwind keeps the classes
const PAPER: Record<Paper, string> = {
  yellow: 'paper-yellow',
  pink: 'paper-pink',
  blue: 'paper-blue',
  white: 'paper-white',
};

/** A sheet torn from the order book. Yellow: orders. Pink: needs a person. Blue: contacts and campaigns. */
export default function Slip({ paper, className = '', children }: { paper: Paper; className?: string; children: ReactNode }) {
  return (
    <div className={`slip-shadow ${PAPER[paper]}`}>
      <div className={`slip bg-surface text-ink px-5 pt-4 pb-7 ${className}`}>{children}</div>
    </div>
  );
}

/** Title line of a slip, with its status stamped on the right. */
export function SlipHead({ title, stamp }: { title: string; stamp: string }) {
  return (
    <div className="flex items-start justify-between gap-3 pb-3 border-b-2 border-ink">
      <p className="font-bold text-xl leading-7">{title}</p>
      <p className="stamp">{stamp}</p>
    </div>
  );
}
