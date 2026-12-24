import type { ReactNode } from 'react';

const LAYERS = 9;

/**
 * A phone drawn in 3D with CSS only: nothing to download, and the screen stays real text.
 * Its thickness is a stack of thin layers behind the screen. `front` floats in front of the glass.
 * The turn on scroll is in index.css (.phone).
 */
export default function Phone({ children, front }: { children: ReactNode; front?: ReactNode }) {
  return (
    <div className="phone-scene">
      <div className="phone">
        {Array.from({ length: LAYERS }, (_, i) => (
          <span key={i} aria-hidden="true" className="phone-edge" style={{ transform: `translateZ(${-2.5 * (i + 1)}px)` }} />
        ))}
        <div className="relative rounded-[40px] bg-[#101413] p-[9px]">
          <div className="overflow-hidden rounded-[31px]">{children}</div>
        </div>
        {front}
      </div>
    </div>
  );
}
