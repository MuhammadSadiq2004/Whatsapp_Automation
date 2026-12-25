/**
 * The + at the end of a row that opens. It turns into a − by itself: put it inside a
 * `group` that is either an open <details> or a button with aria-expanded.
 */
export default function PlusMinus() {
  return (
    <span
      aria-hidden="true"
      className="relative block w-8 h-8 shrink-0 rounded-lg border border-line-strong bg-surface transition-colors duration-200 group-hover:border-ink group-open:border-ink group-open:bg-transparent group-aria-expanded:border-ink group-aria-expanded:bg-transparent"
    >
      <span className="absolute left-1/2 top-1/2 -ml-[7px] -mt-px w-3.5 h-0.5 bg-current" />
      <span className="absolute left-1/2 top-1/2 -ml-px -mt-[7px] w-0.5 h-3.5 bg-current transition-transform duration-200 group-open:rotate-90 group-aria-expanded:rotate-90" />
    </span>
  );
}
