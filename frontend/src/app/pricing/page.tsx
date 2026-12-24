import type { Metadata } from 'next';
import CTABand from '../../components/CTABand';
import PublicPage, { PageIntro } from '../../components/PublicPage';
import Slip from '../../components/Slip';
import { ButtonLink } from '../../components/ui';

export const metadata: Metadata = { title: 'Pricing' };

const PLANS = [
  { name: 'Starter', price: '$29', period: 'per month', volume: 'Up to 1,000 messages a month', fit: 'Small businesses getting started', cta: 'Create an account', href: '/signup' },
  { name: 'Professional', price: '$79', period: 'per month', volume: 'Up to 10,000 messages a month', fit: 'Growing businesses with more chats', cta: 'Create an account', href: '/signup' },
  { name: 'Enterprise', price: 'Custom', period: 'agreed with you', volume: 'Message volume agreed with you', fit: 'Large organizations', cta: 'Contact us', href: '/help#contact' },
];

const NOTES = [
  { title: 'Every plan has every feature', text: 'The bot, orders, inbox, products, campaigns, analytics and webhooks. Plans differ only in how many messages they cover.' },
  { title: 'Meta’s charges are separate', text: 'WhatsApp charges for marketing messages. Meta sets the rates by country, and they change over time, so check Meta’s pricing before a large campaign.' },
];

export default function PricingPage() {
  return (
    <PublicPage>
      <PageIntro title="Pricing">These are our planned prices. Nothing is charged yet.</PageIntro>
      <section className="bg-canvas" aria-label="Plans">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 md:py-20">
          <Slip paper="white" className="sm:!px-10 sm:!pt-6 sm:!pb-12">
            <ul className="divide-y divide-dashed divide-line-strong">
              {PLANS.map((plan) => (
                <li key={plan.name} className="py-7 md:py-9 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-[1fr_18rem_1.2fr_11rem] lg:items-center">
                  <h2 className="display text-2xl md:text-3xl">{plan.name}</h2>
                  <p className="flex flex-wrap items-baseline gap-x-2 sm:row-start-2 lg:row-start-auto">
                    <span className="display text-5xl md:text-6xl tabular-nums">{plan.price}</span>
                    <span className="text-sm text-muted">{plan.period}</span>
                  </p>
                  <div className="sm:row-span-2 lg:row-span-1">
                    <p className="font-medium text-ink">{plan.volume}</p>
                    <p className="text-muted text-[15px] mt-0.5">{plan.fit}</p>
                  </div>
                  <ButtonLink href={plan.href} size="lg" className="mt-2 sm:col-span-2 lg:col-span-1 lg:mt-0 lg:w-44">{plan.cta}</ButtonLink>
                </li>
              ))}
            </ul>
          </Slip>
          <dl className="mt-12 grid md:grid-cols-2 gap-x-16 gap-y-6">
            {NOTES.map((n) => (
              <div key={n.title}>
                <dt className="font-semibold text-ink">{n.title}</dt>
                <dd className="text-muted mt-1 max-w-md text-pretty">{n.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <CTABand />
    </PublicPage>
  );
}
