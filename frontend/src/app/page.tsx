import Hero from '../components/Hero';
import ChatOutcomes from '../components/ChatOutcomes';
import ProductPreview from '../components/ProductPreview';
import DemoPreview from '../components/DemoPreview';
import CTABand from '../components/CTABand';
import PublicPage from '../components/PublicPage';

const FACTS = [
  { title: 'You can step in at any time', text: 'Take over any chat, reply yourself, then hand it back to the bot.' },
  { title: 'Your data stays in your account', text: 'Each business sees only its own customers, chats and orders. Replies are written by Google’s Gemini AI, so customer messages are sent there.' },
  { title: 'Failed messages are shown', text: 'If a message isn’t delivered, you see it, with the reason.' },
];

export default function HomePage() {
  return (
    <PublicPage>
      <Hero />
      <ChatOutcomes />
      <ProductPreview />
      <DemoPreview />
      <CTABand>
        <dl className="space-y-8">
          {FACTS.map((f) => (
            <div key={f.title}>
              <dt className="text-lg font-semibold text-ink">{f.title}</dt>
              <dd className="text-[17px] leading-7 text-muted mt-1 text-pretty">{f.text}</dd>
            </div>
          ))}
        </dl>
      </CTABand>
    </PublicPage>
  );
}
