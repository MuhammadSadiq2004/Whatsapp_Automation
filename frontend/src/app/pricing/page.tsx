import type { Metadata } from 'next';
import Link from 'next/link';
import CTABand from '../../components/CTABand';
import { Check } from '../../components/Icons';
import PublicPage, { PageIntro } from '../../components/PublicPage';
import Slip, { SlipHead } from '../../components/Slip';
import { ButtonLink } from '../../components/ui';
import { SHOPIFY_SOON } from '@/lib/release';

export const metadata: Metadata = { title: 'Pricing' };

const PLANS = [
  { name: 'Starter', fit: 'Small businesses getting started', volume: 'Up to 1,000', price: '$29', period: 'per month', cta: 'Create an account', href: '/signup' },
  { name: 'Professional', fit: 'Growing businesses with more chats', volume: 'Up to 10,000', price: '$79', period: 'per month', cta: 'Create an account', href: '/signup' },
  { name: 'Enterprise', fit: 'Large organizations', volume: 'Agreed with you', price: 'Custom', period: '', cta: 'Contact us', href: '/help#contact' },
];

// The ids are the sections of the features page
const INCLUDED = [
  { label: 'WhatsApp bot', id: 'answers' },
  { label: 'Product categories', id: 'categories' },
  { label: 'Orders', id: 'orders' },
  { label: 'Inbox', id: 'inbox' },
  { label: 'Products and files', id: 'information' },
  { label: 'Shopify', id: 'shopify', soon: SHOPIFY_SOON },
  { label: 'Campaigns', id: 'campaigns' },
  { label: 'Support analytics', id: 'analytics' },
  { label: 'Webhooks', id: 'webhooks' },
];

const COLUMNS = 'lg:grid lg:grid-cols-[1.35fr_1fr_1fr_11rem] lg:gap-x-8';

export default function PricingPage() {
  return (
    <PublicPage>
      <PageIntro title="Pricing">These are our planned prices. Nothing is charged yet.</PageIntro>

      <section className="bg-canvas" aria-labelledby="plans-title">
        <div className="page section-y">
          <h2 id="plans-title" className="display-section">Pick a plan by how many messages you need</h2>
          <div className="slip-print mt-8 lg:mt-10">
            <Slip paper="white" className="!px-0 !pt-0 sm:!pb-10">
              <div aria-hidden="true" className={`hidden ${COLUMNS} px-10 pt-6 pb-4 border-b-[1.5px] border-ink text-sm font-medium text-muted`}>
                <span>Plan</span><span>Messages a month</span><span>Price</span>
              </div>
              <ul className="divide-y divide-dashed divide-line-strong">
                {PLANS.map((plan) => (
                  <li key={plan.name} className={`group px-5 sm:px-10 py-7 lg:py-8 transition-colors hover:bg-subtle lg:items-center ${COLUMNS}`}>
                    <div>
                      <h3 className="display text-[22px] md:text-2xl">{plan.name}</h3>
                      <p className="mt-1 text-[15px] text-muted">{plan.fit}</p>
                    </div>
                    <p className="mt-5 lg:mt-0 flex items-baseline justify-between gap-4 lg:block">
                      <span className="text-[15px] text-muted lg:sr-only">Messages a month</span>
                      <span className="text-lg font-semibold tabular-nums">{plan.volume}</span>
                    </p>
                    <p className="mt-2 lg:mt-0 flex items-baseline justify-between gap-4 lg:block">
                      <span className="text-[15px] text-muted lg:sr-only">Price</span>
                      <span>
                        <span className="display text-[2rem] leading-none tabular-nums">{plan.price}</span>
                        {plan.period && <span className="ml-2 text-[15px] text-muted">{plan.period}</span>}
                      </span>
                    </p>
                    <ButtonLink href={plan.href} size="lg" className="mt-6 lg:mt-0 w-full group-hover:border-brand group-hover:bg-brand group-hover:text-on-brand hover:!bg-brand">{plan.cta}</ButtonLink>
                  </li>
                ))}
              </ul>
            </Slip>
          </div>
        </div>
      </section>

      <div className="page section-y grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-14">
        <section aria-labelledby="included-title">
          <h2 id="included-title" className="display text-[1.75rem] md:text-[2rem] leading-[1.15]">Every plan has every feature</h2>
          <p className="mt-3 text-[17px] leading-7 text-muted max-w-[480px] text-pretty">Plans differ only in how many messages they cover.</p>
          <ul className="mt-5 grid sm:grid-cols-2 gap-x-8">
            {INCLUDED.map((f) => (
              <li key={f.id} className="flex items-center gap-3 min-h-11">
                <Check className="w-5 h-5 shrink-0 text-brand-ink" />
                <Link href={`/features#${f.id}`} className="link">{f.label}</Link>
                {f.soon && <span className="-ml-1 text-sm text-muted">Coming soon</span>}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="meta-title">
          <h2 id="meta-title" className="display text-[1.75rem] md:text-[2rem] leading-[1.15]">Meta’s charges are separate</h2>
          <p className="mt-3 text-[17px] leading-7 text-muted max-w-[480px] text-pretty">WhatsApp charges for marketing messages. That bill comes from Meta, not from us.</p>
          <div className="mt-7 max-w-[480px]">
            <Slip paper="white">
              <SlipHead title="What you pay for" stamp="Two bills" />
              <dl className="divide-y divide-dashed divide-line-strong text-[15px]">
                <div className="py-4">
                  <dt className="font-semibold">Your Karoobaat plan</dt>
                  <dd className="mt-0.5 text-muted">One price a month. Nothing is charged yet.</dd>
                </div>
                <div className="pt-4 pb-2">
                  <dt className="font-semibold">WhatsApp marketing messages</dt>
                  <dd className="mt-0.5 text-muted">Meta sets the rates by country, and they change over time. Check Meta’s pricing before a large campaign.</dd>
                </div>
              </dl>
            </Slip>
          </div>
        </section>
      </div>

      <CTABand />
    </PublicPage>
  );
}
