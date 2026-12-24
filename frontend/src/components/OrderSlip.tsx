import Slip, { SlipHead } from './Slip';

/** The order from the example chat, as the shop receives it. Keep it in step with WhatsAppChat. */
export default function OrderSlip({ compact }: { compact?: boolean }) {
  return (
    <Slip paper="yellow" className={compact ? '!px-4 !pt-3.5 !pb-6' : ''}>
      <SlipHead title="Order 7F3A21C9" stamp="New" compact={compact} />
      <dl className={`mt-3 tabular-nums ${compact ? 'text-sm' : 'text-[15px]'}`}>
        <div className="flex justify-between gap-3 pb-3">
          <dt>2 × Classic Tee, navy, L</dt>
          <dd className="whitespace-nowrap">Rs. 3,000</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 pt-2.5 border-t border-dashed border-line-strong">
          <dt className="font-semibold">Total</dt>
          <dd className={`display whitespace-nowrap ${compact ? 'text-xl' : 'text-2xl'}`}>Rs. 3,000</dd>
        </div>
      </dl>
    </Slip>
  );
}
