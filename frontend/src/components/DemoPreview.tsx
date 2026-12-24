import Slip from './Slip';
import { ButtonLink } from './ui';

const STEPS = [
  { title: 'Connect your number', text: 'Add your WhatsApp Business number using the details from Meta.' },
  { title: 'Add your products and policies', text: 'Type them in or import a file. The bot answers from what you add here.' },
  { title: 'Try the test chat', text: 'Write as a customer and see how the bot replies. Nothing is sent on WhatsApp, and no orders are saved.' },
  { title: 'Let it answer', text: 'Orders and complaints appear in your dashboard, and you can take over any chat.' },
];

/** "How it works", written out on a slip. */
const DemoPreview = () => (
  <section id="how-it-works" className="paper-yellow scroll-mt-16 md:scroll-mt-20">
    <div className="bg-surface text-ink overflow-x-clip">
      <div className="page py-16 md:py-24 lg:py-32 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-10 lg:gap-16 items-start">
        <div className="lg:sticky lg:top-28">
          <h2 className="display text-4xl md:text-6xl">From setup to first order</h2>
          <p className="text-lg md:text-xl text-muted mt-6 max-w-md text-pretty">You can do steps 2 and 3 first, before you connect a number.</p>
          <ButtonLink href="/help" variant="primary" size="xl" className="mt-8 w-full sm:w-auto">Read the setup guide</ButtonLink>
        </div>
        <Slip paper="white" className="sm:!px-10 sm:!pt-8 sm:!pb-12">
          <p className="font-bold text-xl pb-4 border-b-2 border-ink">To do</p>
          <ol className="divide-y divide-dashed divide-line-strong">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4 sm:gap-6 py-6 last:pb-0">
                <span className="display w-10 sm:w-12 shrink-0 text-4xl sm:text-5xl leading-none tabular-nums" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3 className="text-xl font-semibold">{s.title}</h3>
                  <p className="text-[17px] leading-7 text-muted mt-1 text-pretty">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Slip>
      </div>
    </div>
  </section>
);

export default DemoPreview;
