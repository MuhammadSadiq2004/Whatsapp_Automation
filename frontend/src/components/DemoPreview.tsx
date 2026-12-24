import Slip from './Slip';
import { ButtonLink } from './ui';

const STEPS = [
  { title: 'Connect your number', text: 'Add your WhatsApp Business number using the details from Meta.' },
  { title: 'Add your products and policies', text: 'Type them in, import them from your website, or upload a file. The bot answers from what you add here.' },
  { title: 'Try the test chat', text: 'Write as a customer and see how the bot replies. Nothing is sent on WhatsApp, and no orders are saved.' },
  { title: 'Let it answer', text: 'Orders and complaints appear in your dashboard, and you can take over any chat.' },
];

/** "How it works", written out on a slip. */
const DemoPreview = () => (
  <section id="how-it-works" className="paper-yellow scroll-mt-16 md:scroll-mt-[72px]">
    <div className="bg-surface text-ink overflow-x-clip">
      <div className="page section-y grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-10 lg:gap-16 items-start">
        <div className="lg:sticky lg:top-28">
          <h2 className="display-section">From setup to first order</h2>
          <p className="text-[17px] leading-7 text-muted mt-4 max-w-[420px] text-balance">You can do steps 2 and 3 first, before you connect a number.</p>
          <ButtonLink href="/help" variant="primary" size="xl" className="mt-6 lg:mt-7 w-full sm:w-auto">Read the setup guide</ButtonLink>
        </div>
        <div className="scroll-unfold"><Slip paper="white" className="sm:!px-8 sm:!pt-6 sm:!pb-10">
          <p className="font-bold text-[17px] pb-3 border-b-[1.5px] border-ink">To do</p>
          <ol className="divide-y divide-dashed divide-line-strong">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4 sm:gap-5 py-5 last:pb-0">
                <span className="display w-8 shrink-0 text-[32px] leading-none tabular-nums" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3 className="text-[17px] font-semibold">{s.title}</h3>
                  <p className="text-muted mt-1 text-pretty">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Slip></div>
      </div>
    </div>
  </section>
);

export default DemoPreview;
