import Hero from '../components/Hero';
import ChatOutcomes from '../components/ChatOutcomes';
import ProductPreview from '../components/ProductPreview';
import DemoPreview from '../components/DemoPreview';
import CTABand from '../components/CTABand';
import JsonLd from '../components/JsonLd';
import PublicPage from '../components/PublicPage';
import { SOCIALS } from '@/lib/contact';
import { plans } from '@/lib/plans.json';
import { pageMeta, SITE_URL } from '@/lib/seo';

const TITLE = 'WhatsApp Chatbot for Shops in Pakistan | Karoobaat';
const DESCRIPTION = 'Karoobaat answers your customers on WhatsApp in Urdu, Roman Urdu or English, takes their orders and calls you in when needed. Try it free.';

export const metadata = { ...pageMeta('/', TITLE, DESCRIPTION), title: { absolute: TITLE } };

const ORGANIZATION = { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'Karoobaat', url: SITE_URL, logo: `${SITE_URL}/icon-512.png`, sameAs: SOCIALS.map((s) => s.href) };
const ABOUT_SITE = {
  '@context': 'https://schema.org',
  '@graph': [
    ORGANIZATION,
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: 'Karoobaat', url: SITE_URL, publisher: { '@id': ORGANIZATION['@id'] } },
    {
      '@type': 'SoftwareApplication',
      name: 'Karoobaat',
      url: SITE_URL,
      description: DESCRIPTION,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      publisher: { '@id': ORGANIZATION['@id'] },
      offers: plans.map((p) => ({ '@type': 'Offer', name: p.name, price: p.price, priceCurrency: 'PKR', url: `${SITE_URL}/pricing` })),
    },
  ],
};

const FACTS = [
  { title: 'You can step in at any time', text: 'Take over any chat, reply yourself, then hand it back to the bot.' },
  { title: 'Your data stays in your account', text: 'Each business sees only its own customers, chats and orders. Replies are written by Google’s Gemini AI, so customer messages and voice recordings are sent there.' },
  { title: 'Failed messages are shown', text: 'If a message isn’t delivered, you see it, with the reason.' },
];

export default function HomePage() {
  return (
    <PublicPage>
      <JsonLd data={ABOUT_SITE} />
      <Hero />
      <ChatOutcomes />
      <ProductPreview />
      <DemoPreview />
      <CTABand>
        <dl className="space-y-6">
          {FACTS.map((f) => (
            <div key={f.title}>
              <dt className="font-semibold text-ink">{f.title}</dt>
              <dd className="text-muted mt-1 text-pretty">{f.text}</dd>
            </div>
          ))}
        </dl>
      </CTABand>
    </PublicPage>
  );
}
