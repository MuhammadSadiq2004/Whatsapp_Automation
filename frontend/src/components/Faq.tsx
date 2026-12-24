import { ChevronDown } from './Icons';

/** Questions that open and close without any JavaScript. */
export default function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="border-y border-line divide-y divide-line">
      {items.map((item) => (
        <details key={item.q} className="group">
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-4 py-4 text-ink font-medium hover:text-brand-ink">
            {item.q}
            <ChevronDown className="w-5 h-5 shrink-0 text-faint transition-transform group-open:rotate-180" />
          </summary>
          <p className="text-muted pb-5 max-w-2xl text-pretty">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
