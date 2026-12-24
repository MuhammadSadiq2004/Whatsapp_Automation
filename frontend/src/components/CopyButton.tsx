'use client'

import { useEffect, useState } from 'react';
import { Check, Copy } from './Icons';
import { cn } from './ui';

/** Copies a value and says so for two seconds. */
export default function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <span className="inline-flex items-center">
      <button
        type="button"
        aria-label={`Copy ${label}`}
        title={`Copy ${label}`}
        onClick={() => navigator.clipboard?.writeText(value).then(() => setCopied(true)).catch(() => {})}
        className={cn('tap-icon w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors hover:bg-subtle', copied ? 'text-brand-ink' : 'text-muted hover:text-ink')}
      >
        {copied ? <Check className="pop w-4 h-4" /> : <Copy className="w-4 h-4" />}
      </button>
      <span role="status" className="text-sm font-medium text-brand-ink">{copied && 'Copied'}</span>
    </span>
  );
}
