import PlusMinus from './PlusMinus';

/** Questions that open and close without any JavaScript. */
export default function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="border-y border-line divide-y divide-line">
      {items.map((item) => (
        <details key={item.q} className="faq group">
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-4 py-3.5 text-ink font-medium focus-visible:-outline-offset-2">
            {item.q}
            <PlusMinus />
          </summary>
          <p className="text-muted pt-0.5 pb-5 max-w-2xl text-pretty">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
