'use client'

import { useEffect, useState } from 'react';
import PlusMinus from './PlusMinus';
import { cn } from './ui';

type Item = { id: string; title: string };

/** Links to the sections of a long page: beside them on desktops, in a row that opens on smaller screens. */
export default function OnThisPage({ items }: { items: Item[] }) {
  const [current, setCurrent] = useState(items[0].id);

  // The current section is the last one to pass a line a third of the way down the screen.
  // At the very bottom it is the last section, which may be too short to get that far.
  useEffect(() => {
    const update = () => {
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const passed = items.filter((i) => (document.getElementById(i.id)?.getBoundingClientRect().top ?? Infinity) <= window.innerHeight / 3);
      setCurrent((atBottom ? items : passed).at(-1)?.id ?? items[0].id);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [items]);

  return (
    <nav aria-label="On this page" className="lg:sticky lg:top-[72px] lg:self-start lg:pt-16 lg:pb-8">
      <details className="faq group lg:hidden border-b border-line">
        <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-4 py-4 font-medium text-ink focus-visible:-outline-offset-2">
          On this page
          <PlusMinus />
        </summary>
        <ul className="pb-3 sm:columns-2 sm:gap-8">
          {items.map((i) => (
            <li key={i.id} className="break-inside-avoid">
              <a href={`#${i.id}`} className="flex items-center min-h-11 text-muted hover:text-ink focus-visible:-outline-offset-2">{i.title}</a>
            </li>
          ))}
        </ul>
      </details>

      <div className="hidden lg:block">
        <p className="text-sm font-semibold text-ink mb-3">On this page</p>
        <ul className="border-l border-line-strong">
          {items.map((i) => (
            <li key={i.id}>
              <a
                href={`#${i.id}`}
                aria-current={current === i.id ? 'location' : undefined}
                className={cn(
                  '-ml-px block border-l-2 py-2 pl-4 text-[15px] leading-5 transition-colors',
                  current === i.id ? 'border-brand font-semibold text-ink' : 'border-transparent text-muted hover:border-line-strong hover:text-ink'
                )}
              >
                {i.title}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
