import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import CTABand from '../../components/CTABand';
import { Check } from '../../components/Icons';
import MessageCounting from '../../components/MessageCounting';
import PublicPage, { PageIntro } from '../../components/PublicPage';
import Slip, { SlipHead } from '../../components/Slip';
import { ButtonLink } from '../../components/ui';
import { SHOPIFY_SOON } from '@/lib/release';
import { currency, plans, trial } from '@/lib/plans.json';

const number = (n: number) => n.toLocaleString('en-US');

export const metadata = pageMeta('/pricing', `WhatsApp Chatbot Price in Pakistan: from ${currency} ${number(plans[0].price)}`, `Karoobaat plans start at ${currency} ${number(plans[0].price)} a month for ${number(plans[0].messages)} messages. Every plan has every feature. Free for ${trial.days} days, no card needed.`);

const FIT: Record<string, string> = { starter: 'Small businesses getting started', growth: 'Growing businesses with more chats', professional: 'Busy businesses with chats all day' };

const PLANS = [
  { name: 'Free trial', fit: 'Try everything with your own customers', volume: number(trial.messages), price: `${currency} 0`, period: `for ${trial.days} days`, cta: 'Start free', href: '/signup' },
  ...plans.map((p) => ({ name: p.name, fit: FIT[p.id], volume: `Up to ${number(p.messages)}`, price: `${currency} ${number(p.price)}`, period: 'per month', cta: 'Create an account', href: '/signup' })),
  { name: 'Enterprise', fit: 'Large organizations', volume: 'Agreed with you', price: 'Custom', period: '', cta: 'Contact us', href: '/help#contact' },
];

// The ids are the sections of the features page
const INCLUDED = [
  { label: 'WhatsApp bot', id: 'answers' },
  { label: 'Product categories', id: 'categories' },
  { label: 'Orders', id: 'orders' },
  { label: 'Payments and delivery', id: 'payments' },
  { label: 'Inbox', id: 'inbox' },
  { label: 'Products and files', id: 'information' },
  { label: 'Shopify', id: 'shopify', soon: SHOPIFY_SOON },
  { label: 'Campaigns', id: 'campaigns' },
  { label: 'Support analytics', id: 'analytics' },
  { label: 'Webhooks', id: 'webhooks' },
];

const COLUMNS = 'lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_15.5rem_11rem] lg:gap-x-6';

export default function PricingPage() {
  return (
    <PublicPage>
      <PageIntro title="Pricing">Start with a free trial: {trial.days} days or {trial.messages} messages, whichever ends first. You don’t need a card.</PageIntro>

      <section className="bg-canvas" aria-labelledby="plans-title">
        <div className="page section-y">
          <h2 id="plans-title" className="display-section">Pick a plan by how many messages you need</h2>
          <div className="slip-print mt-8 lg:mt-10">
            <Slip paper="white" className="!px-0 !pt-0 sm:!pb-10">
              <div aria-hidden="true" className={`hidden ${COLUMNS} px-10 pt-6 pb-4 border-b-[1.5px] border-ink text-sm font-medium text-muted`}>
                <span>Plan</span><span>Messages</span><span>Price</span>
              </div>
              <ul className="divide-y divide-dashed divide-line-strong">
                {PLANS.map((plan) => (
                  <li key={plan.name} className={`group px-5 sm:px-10 py-7 lg:py-8 transition-colors hover:bg-subtle lg:items-center ${COLUMNS}`}>
                    <div>
                      <h3 className="display text-[22px] md:text-2xl">{plan.name}</h3>
                      <p className="mt-1 text-[15px] text-muted">{plan.fit}</p>
                    </div>
                    <p className="mt-5 lg:mt-0 flex items-baseline justify-between gap-4 lg:block">
                      <span className="text-[15px] text-muted lg:sr-only">Messages</span>
                      <span className="text-lg font-semibold tabular-nums">{plan.volume}</span>
                    </p>
                    <p className="mt-2 lg:mt-0 flex items-baseline justify-between gap-4 lg:block">
                      <span className="text-[15px] text-muted lg:sr-only">Price</span>
                      <span>
                        <span className="display text-[1.625rem] sm:text-[2rem] leading-none tabular-nums whitespace-nowrap">{plan.price}</span>
                        {plan.period && <span className="ml-2 text-[15px] text-muted whitespace-nowrap">{plan.period}</span>}
                      </span>
                    </p>
                    <ButtonLink href={plan.href} size="lg" className="mt-6 lg:mt-0 w-full group-hover:border-brand group-hover:bg-brand group-hover:text-on-brand hover:!bg-brand">{plan.cta}</ButtonLink>
                  </li>
                ))}
              </ul>
            </Slip>
          </div>
          <h2 className="display text-[1.75rem] md:text-[2rem] leading-[1.15] mt-14 lg:mt-16">What counts as a message</h2>
          <MessageCounting className="mt-6 text-[15px] leading-6" />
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
          <h2 id="meta-title" className="scroll-mt-24 display text-[1.75rem] md:text-[2rem] leading-[1.15]">Meta’s charges are separate</h2>
          <p className="mt-3 text-[17px] leading-7 text-muted max-w-[480px] text-pretty">Meta runs WhatsApp and charges for messages on the official connection. That bill comes from Meta, not from us.</p>
          <div className="mt-7 max-w-[480px]">
            <Slip paper="white">
              <SlipHead title="What you pay for" stamp="Two bills" />
              <dl className="divide-y divide-dashed divide-line-strong text-[15px]">
                <div className="py-4">
                  <dt className="font-semibold">Your Karoobaat plan</dt>
                  <dd className="mt-0.5 text-muted">One price a month. You pay by bank transfer or mobile wallet, and we start your plan when we’ve checked the payment.</dd>
                </div>
                <div className="py-4">
                  <dt className="font-semibold">Replies and order updates on WhatsApp</dt>
                  <dd className="mt-0.5 text-muted">Meta gives each number 1,000 free messages a month and charges for each one after that. An answer about one product is one message. Each extra photo is one more. You can see how many you’ve used.</dd>
                </div>
                <div className="pt-4 pb-2">
                  <dt className="font-semibold">Campaign messages on WhatsApp</dt>
                  <dd className="mt-0.5 text-muted">Charged from the first one, at a higher rate. Rates depend on the country and change, so check <a href="https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing" target="_blank" rel="noopener noreferrer" className="link">Meta’s pricing</a>.</dd>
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
