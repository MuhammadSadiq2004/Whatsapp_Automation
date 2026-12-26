import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import CTABand from '../../components/CTABand';
import CopyButton from '../../components/CopyButton';
import Faq from '../../components/Faq';
import PublicPage, { PageIntro } from '../../components/PublicPage';
import Slip, { SlipHead } from '../../components/Slip';
import SocialIcon from '../../components/SocialIcon';
import { SOCIALS } from '@/lib/contact';
import { SHOPIFY_SOON } from '@/lib/release';

export const metadata = pageMeta('/about', 'About and Contact', 'Karoobaat is a WhatsApp bot for shops whose customers ask, order and complain in the chat. See how it handles their messages and how to reach us.');

const SPLIT = [
  { paper: 'white', title: 'The bot handles', stamp: 'Any time', items: ['Questions about price, stock and delivery', 'Voice messages', 'Writing down each order'] },
  { paper: 'pink', title: 'You handle', stamp: 'Needs you', items: ['Refunds', 'Checking payments', 'Anyone who asks for a person'] },
] as const;

const DATA = [
  { title: 'Who can see them', text: 'Your dashboard needs a login, and each business can only see its own data.' },
  { title: 'How replies are written', text: 'The bot sends customer messages and voice recordings, along with relevant product and policy text, to Google’s Gemini AI service. Pictures are sent there only if the business switched on finding products by picture. The bot then also looks at a picture to tell a payment screenshot from a product photo.' },
  { title: 'How they travel', text: 'Messages travel through WhatsApp, which is run by Meta.' },
  { title: 'Your WhatsApp access token', text: 'It is stored encrypted and never shown again.' },
];

const FAQS = [
  {
    q: 'How do I get started?',
    a: "Connect your WhatsApp Business number through Meta's official Cloud API, then add your products and policies. The bot answers customers from that information. Orders, complaints and chats that need a person appear in your dashboard.",
  },
  {
    q: 'Can I connect other tools?',
    a: `Yes, with webhooks. The app can send events such as new orders, complaints and unsubscribes to any web address you choose. ${SHOPIFY_SOON ? 'A ready-made Shopify connection is coming soon.' : 'Shopify has a ready-made connection.'} There are none for other shop systems or CRMs.`,
  },
];

const CONTACT = [
  { label: 'Email', value: 'msfaisal.bese23seecs@seecs.edu.pk', link: 'mailto:msfaisal.bese23seecs@seecs.edu.pk' },
  { label: 'Email', value: 'ijazabd41@gmail.com', link: 'mailto:ijazabd41@gmail.com' },
  { label: 'Phone', value: '+92 308 2952571', link: 'tel:+923082952571' },
  { label: 'WhatsApp', value: '+92 308 2952571', link: 'https://wa.me/923082952571' },
];

const HEADING = 'display text-[1.75rem] md:text-[2rem] leading-[1.15]';

export default function AboutPage() {
  return (
    <PublicPage>
      <PageIntro title="For shops that sell in the chat">
        Karoobaat is for businesses whose customers ask, order and complain on WhatsApp.
      </PageIntro>

      <section className="page section-y grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-10 items-center">
        <div>
          <h2 className="display-section">When a shop sells on WhatsApp, the chat is the shop</h2>
          <div className="mt-5 space-y-4 text-[17px] leading-7 text-muted max-w-[520px] text-pretty">
            <p>
              The same questions about price, stock and delivery come in all day,
              and an order can get lost between two other conversations.
            </p>
            <p>
              The bot handles the questions it can answer from your own products and policies, and writes down each order.
              It isn’t there to replace you. When a customer needs a person, it stops, and the chat waits in your Inbox.
            </p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          {SPLIT.map((s) => (
            <div key={s.title} className="slip-lift">
              <Slip paper={s.paper}>
                <SlipHead title={s.title} stamp={s.stamp} />
                <ul className="mt-1 divide-y divide-dashed divide-line-strong text-[15px] leading-[22px]">
                  {s.items.map((i) => <li key={i} className="py-2.5">{i}</li>)}
                </ul>
              </Slip>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-canvas border-y border-line">
        <div className="page section-y">
          <h2 className="display-section">What happens to customer messages</h2>
          <dl className="mt-8 lg:mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-8">
            {DATA.map((d) => (
              <div key={d.title} className="border-t border-line-strong pt-4">
                <dt className="text-lg font-semibold text-ink">{d.title}</dt>
                <dd className="mt-1.5 text-muted max-w-[480px] text-pretty">{d.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="page section-y grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-14">
        <section>
          <h2 className={HEADING}>Questions</h2>
          <div className="mt-6"><Faq items={FAQS} /></div>
          <p className="mt-5 text-muted">Setting up? Follow the <Link href="/help" className="link">setup guide</Link>.</p>
        </section>

        <section>
          <h2 className={HEADING}>Contact</h2>
          <dl className="mt-6 border-y border-line divide-y divide-line">
            {CONTACT.map((c) => (
              <div key={c.label + c.value} className="grid sm:grid-cols-[6rem_minmax(0,1fr)] sm:items-center gap-x-4 min-h-[60px] py-2.5">
                <dt className="text-muted">{c.label}</dt>
                <dd className="flex items-center gap-x-1.5 min-w-0 text-ink">
                  <a href={c.link} {...(c.link.startsWith('https') && { target: '_blank', rel: 'noopener noreferrer' })} className="link min-w-0 break-words">{c.value}</a>
                  <CopyButton value={c.value} label={c.label.toLowerCase()} />
                </dd>
              </div>
            ))}
          </dl>

          <h2 className={`${HEADING} mt-12`}>Follow us</h2>
          <ul className="mt-6 grid sm:grid-cols-2 gap-4">
            {SOCIALS.map((s) => (
              <li key={s.name}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-full items-start gap-3.5 rounded-lg border border-line-strong p-4 text-ink hover:bg-canvas transition-colors"
                >
                  <SocialIcon name={s.name} className="size-7 mt-0.5" />
                  <span className="min-w-0">
                    <span className="block font-semibold">{s.name}</span>
                    <span className="block text-[15px] break-words">{s.handle}</span>
                    <span className="mt-1 block text-[15px] text-muted">{s.about}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <CTABand />
    </PublicPage>
  );
}
