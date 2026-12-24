import Slip, { SlipHead } from './Slip';

/** The order from the example chat, as the shop receives it. Keep it in step with WhatsAppChat. */
export default function OrderSlip() {
  return (
    <Slip paper="yellow" className="sm:!px-6 sm:!pt-5 sm:!pb-8">
      <SlipHead title="Order 7F3A21C9" stamp="New" />
      <dl className="mt-4 tabular-nums">
        <div className="flex justify-between gap-4 pb-4 text-[17px]">
          <dt>2 × Classic Tee, navy, L</dt>
          <dd className="whitespace-nowrap">Rs. 3,000</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 pt-4 border-t border-dashed border-line-strong">
          <dt className="font-semibold text-lg">Total</dt>
          <dd className="display text-3xl whitespace-nowrap">Rs. 3,000</dd>
        </div>
      </dl>
    </Slip>
  );
}
