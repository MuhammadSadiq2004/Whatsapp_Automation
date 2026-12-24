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

/** Title line of a slip, with its status, if any, stamped on the right. */
export function SlipHead({ title, stamp, compact, pressed }: { title: string; stamp?: string; compact?: boolean; pressed?: boolean }) {
  return (
    <div className={`flex items-start justify-between gap-3 border-b-[1.5px] border-ink ${compact ? 'pb-2.5' : 'pb-3'}`}>
      <p className={`min-w-0 break-words font-bold leading-6 ${compact ? 'text-base' : 'text-[17px]'}`}>{title}</p>
      {/* A new status is stamped on, so the change is seen */}
      {stamp && <p key={stamp} className={`stamp ${pressed ? 'stamp-pressed' : ''}`}>{stamp}</p>}
    </div>
  );
}

/** The panel an example sits in, on the public pages. */
export function ExamplePanel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl border border-line bg-canvas px-5 py-9 sm:px-8 flex flex-col justify-center ${className}`}>
      <div className="w-full max-w-[520px] mx-auto">{children}</div>
    </div>
  );
}

/** Holds an example slip: it prints as it comes up the screen and lifts under the pointer. */
export function Sheet({ children }: { children: ReactNode }) {
  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="scroll-print"><div className="slip-lift">{children}</div></div>
    </div>
  );
}
