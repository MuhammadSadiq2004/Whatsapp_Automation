import { ButtonLink } from './ui';

const STEPS = [
  { title: 'Connect your number', text: 'Add your WhatsApp Business number using the details from Meta.' },
  { title: 'Add your products and policies', text: 'Type them in or import a file. The bot answers only from what you add.' },
  { title: 'Try the test chat', text: 'Write as a customer and see how the bot replies. Nothing is sent or saved.' },
  { title: 'Let it answer', text: 'Orders and complaints appear in your dashboard, and you can take over any chat.' },
];

/** "How it works" steps. */
const DemoPreview = () => (
  <section id="how-it-works" className="py-20 bg-surface border-y border-line scroll-mt-16">
    <div className="max-w-6xl mx-auto px-4 sm:px-6">
      <h2 className="text-3xl md:text-5xl font-bold text-ink text-center">How It Works</h2>
      <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-12">
        {STEPS.map((s, i) => (
          <li key={s.title} className="rounded-2xl bg-canvas ring-1 ring-line p-6">
            <span className="w-8 h-8 rounded-full bg-brand text-white text-sm font-semibold flex items-center justify-center">{i + 1}</span>
            <h3 className="font-semibold text-ink mt-4">{s.title}</h3>
            <p className="text-sm text-muted mt-1.5">{s.text}</p>
          </li>
        ))}
      </ol>
      <div className="text-center mt-10">
        <ButtonLink href="/help" size="lg">Read the setup guide</ButtonLink>
      </div>
    </div>
  </section>
);

export default DemoPreview;
