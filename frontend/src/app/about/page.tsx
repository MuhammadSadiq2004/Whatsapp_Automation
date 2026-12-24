import type { Metadata } from 'next';
import CTABand from '../../components/CTABand';
import Faq from '../../components/Faq';
import PublicPage, { PageIntro } from '../../components/PublicPage';

export const metadata: Metadata = { title: 'About' };

const FAQS = [
  {
    q: 'How do I get started?',
    a: "Connect your WhatsApp Business number through Meta's official Cloud API, then add your products and policies. The bot answers customers from that information. Orders, complaints and chats that need a person appear in your dashboard.",
  },
  {
    q: 'What happens to customer messages?',
    a: "Your dashboard needs a login, and each business can only see its own data. Your WhatsApp access token is stored encrypted and never shown again. To write its replies, the bot sends customer messages, along with relevant product and policy text, to Google's Gemini AI service. Messages travel through WhatsApp, which is run by Meta.",
  },
  {
    q: 'Can I connect other tools?',
    a: 'Yes, with webhooks. The app can send events such as new orders, complaints and opt-outs to any web address you choose. There are no ready-made integrations for specific CRM or shop systems.',
  },
  {
    q: 'How do I get help?',
    a: 'Contact us by email or WhatsApp using the details on this page. The Help page has a step-by-step setup guide.',
  },
];

const CONTACT = [
  { label: 'Email', value: 'mstariq.bese23seecs@seecs.edu.pk', link: 'mailto:mstariq.bese23seecs@seecs.edu.pk' },
  { label: 'Email', value: 'msfaisal.bese23seecs@seecs.edu.pk', link: 'mailto:msfaisal.bese23seecs@seecs.edu.pk' },
  { label: 'Phone', value: '+92 308 2952571', link: 'tel:+923082952571' },
  { label: 'WhatsApp', value: '+92 308 2952571', link: 'https://wa.me/923082952571' },
  { label: 'Address', value: 'SEECS, NUST, Islamabad', link: null },
];

export default function AboutPage() {
  return (
    <PublicPage>
      <PageIntro title="For shops that sell in the chat">
        Chatslip is for businesses whose customers ask, order and complain on WhatsApp.
      </PageIntro>

      <div className="page divide-y divide-line">
        <section className="py-12 md:py-16 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-6 lg:gap-16">
          <h2 className="display text-[22px] md:text-2xl">Why we made it</h2>
          <div className="text-[17px] leading-7 text-muted space-y-4 max-w-[640px] text-pretty">
            <p className="display text-[1.625rem] md:text-3xl leading-tight">When a shop sells on WhatsApp, the chat is the shop.</p>
            <p>
              The same questions about price, stock and delivery come in all day,
              and an order can get lost between two other conversations.
            </p>
            <p>
              The bot handles the questions it can answer from your own products and policies, and writes down each order.
              It isn’t there to replace you. When someone wants a refund, has a payment problem or asks for a person,
              it stops, and the chat waits in your Inbox.
            </p>
          </div>
        </section>

        <section className="py-12 md:py-16 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-6 lg:gap-16">
          <h2 className="display text-[22px] md:text-2xl">Questions</h2>
          <Faq items={FAQS} />
        </section>

        <section className="py-12 md:py-16 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-6 lg:gap-16">
          <h2 className="display text-[22px] md:text-2xl">Contact</h2>
          <dl className="space-y-3">
            {CONTACT.map((c) => (
              <div key={c.label + c.value} className="grid sm:grid-cols-[7rem_1fr] gap-x-4">
                <dt className="text-muted">{c.label}</dt>
                <dd className="break-words text-ink">{c.link ? <a href={c.link} className="link">{c.value}</a> : c.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <CTABand />
    </PublicPage>
  );
}
