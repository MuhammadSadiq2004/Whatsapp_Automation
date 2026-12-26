import { pageMeta } from '@/lib/seo';
import type { ReactNode } from 'react';
import Bubble from '../../components/Bubble';
import CTABand from '../../components/CTABand';
import { Check } from '../../components/Icons';
import OnThisPage from '../../components/OnThisPage';
import OrderSlip from '../../components/OrderSlip';
import PublicPage, { PageIntro } from '../../components/PublicPage';
import Slip, { ExamplePanel, Sheet, SlipHead } from '../../components/Slip';
import { SHOPIFY_SOON } from '@/lib/release';

export const metadata = pageMeta('/features', 'WhatsApp Bot Features: Orders, Inbox, Shopify', 'What the Karoobaat WhatsApp bot does for your shop: answers customers, takes orders, sends payment details, syncs Shopify and sends offers.');

// Only list what the app really does. Update this page when features change.
// Everything in the examples is made up.
const FEATURES: { id: string; title: string; text: string; where: string; points: string[]; soon?: boolean; example: ReactNode }[] = [
  {
    id: 'answers', title: 'Answer customers', where: 'WhatsApp & bot',
    text: 'The bot replies on your WhatsApp number using your products and the files you upload.',
    points: ['Says so when the answer isn’t in your information', 'Replies in the customer’s language', 'Understands voice messages', 'Sends product photos with the price', 'Friendly, professional, casual, brief or your own style'],
    example: (
      <div className="space-y-2.5">
        <Bubble from="customer">How long does delivery to Lahore take?</Bubble>
        <Bubble from="bot">Delivery to Lahore takes 2 to 3 working days.</Bubble>
        <Bubble from="customer">And do you gift wrap?</Bubble>
        <Bubble from="bot">I don’t have that information. Would you like to talk to someone from our team?</Bubble>
      </div>
    ),
  },
  {
    id: 'categories', title: 'Help customers browse', where: 'Products',
    text: 'When someone asks what you sell, the bot offers your categories first instead of sending the whole list.',
    points: ['Customers reply with a number or a name', 'Up to eight products at a time, with prices', 'AI can suggest the categories, and you check them before saving', 'Customers can also send a photo, and the bot looks for the same product or a similar one'],
    example: (
      <div className="space-y-2.5">
        <Bubble from="customer">What do you sell?</Bubble>
        <Bubble from="bot"><strong className="font-semibold">What are you looking for?</strong><Lines items={['1. Shirts', '2. Bags', '3. Mugs']} /></Bubble>
        <Bubble from="customer">2</Bubble>
        <Bubble from="bot"><strong className="font-semibold">Bags</strong> (1–3 of 3)<Lines items={['1. Canvas Tote — Rs. 900', '2. Laptop Sleeve — Rs. 1,800', '3. Weekend Bag — Rs. 4,200']} /></Bubble>
      </div>
    ),
  },
  {
    id: 'orders', title: 'Take orders', where: 'Orders',
    text: 'Customers order in the chat. The bot asks where to deliver, sends a priced summary, and places the order when they confirm.',
    points: ['Totals always use the prices you set, whatever the customer writes', 'Order messages in English, Urdu or Roman Urdu, like the customer writes', 'Optional reminder for an order that was never confirmed'],
    example: <Sheet><OrderSlip /></Sheet>,
  },
  {
    id: 'payments', title: 'Get paid and send it out', where: 'Orders',
    text: 'The bot can send your Easypaisa, JazzCash or bank details after an order and ask for a screenshot. You decide if the money arrived.',
    points: ['The screenshot appears with the order', 'The bot never marks an order as paid', 'Tracking numbers go to the customer when an order goes out', 'Optional WhatsApp update at each step, within 24 hours of the customer’s last message'],
    example: (
      <Sheet>
        <Slip paper="white">
          <SlipHead title="Order 7F3A21C9" stamp="Out for delivery" />
          <Rows rows={[['Total', 'Rs. 3,000'], ['Payment', 'Received'], ['Courier', 'TCS'], ['Tracking number', '000-0000000']]} />
        </Slip>
      </Sheet>
    ),
  },
  {
    id: 'inbox', title: 'Step in when it matters', where: 'Inbox',
    text: 'Refunds, payment problems and anyone who asks for a person wait for you, and the bot stops replying in that chat.',
    points: ['Alerts on your phone or computer for new orders and chats that need you', 'Chats that need you come first', 'Each complaint has a category and a priority', 'Take over any chat, then hand it back'],
    example: (
      <Sheet>
        <Slip paper="pink">
          <SlipHead title="Payment / refund" stamp="High priority" />
          <p className="mt-3 text-[15px]">Paid twice for the same order and wants a refund. The bot is paused in this chat.</p>
        </Slip>
      </Sheet>
    ),
  },
  {
    id: 'information', title: 'Keep the bot’s information right', where: 'Products and Knowledge base',
    text: 'Prices, stock and descriptions in one list. FAQs, delivery and refund policies as files.',
    points: ['Add products by hand, from your website, or as CSV or JSON', 'Upload PDF, Word and text files', 'Delete a file and the bot stops using it'],
    example: (
      <Sheet>
        <Slip paper="white">
          <SlipHead title="Products" stamp="3 items" />
          <Rows rows={[['Classic Tee', 'Rs. 1,500', '24 in stock'], ['Enamel Mug', 'Rs. 700', '6 left'], ['Canvas Tote', 'Rs. 900', 'Out of stock']]} />
        </Slip>
      </Sheet>
    ),
  },
  {
    id: 'shopify', title: 'Keep Shopify in step', where: 'Products', soon: SHOPIFY_SOON,
    text: 'Connect your Shopify shop once, and manage products and stock there only. WhatsApp follows.',
    points: ['Products, prices, stock and photos are copied for you', 'WhatsApp orders are created in Shopify and lower its stock', 'Cancel an order here and it’s cancelled there too', 'You approve it in Shopify. We never see your password'],
    example: (
      <Sheet>
        <Slip paper="white">
          <SlipHead title="Your Shopify shop" stamp="Synced" />
          <Rows rows={[['Classic Tee', 'Rs. 1,500', '22 in stock'], ['Enamel Mug', 'Rs. 700', '6 in stock']]} />
          <p className="pt-3 border-t border-line-strong text-[15px] text-muted">2 × Classic Tee, ordered on WhatsApp, is order <span className="font-medium text-ink">#1042</span> in Shopify.</p>
        </Slip>
      </Sheet>
    ),
  },
  {
    id: 'campaigns', title: 'Send offers', where: 'Campaigns and Contacts',
    text: 'Send a template Meta has approved to customers who agreed to hear from you.',
    points: ['Pause, resume or cancel while it sends', 'See sent, delivered, read and failed counts', 'STOP unsubscribes a customer automatically'],
    example: (
      <Sheet>
        <Slip paper="blue">
          <SlipHead title="Winter sale" stamp="Completed" />
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 tabular-nums">
            {[['Sent', '182'], ['Delivered', '176'], ['Read', '121'], ['Failed', '2']].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="display text-2xl">{value}</dd>
              </div>
            ))}
          </dl>
        </Slip>
      </Sheet>
    ),
  },
  {
    id: 'analytics', title: 'See what customers need', where: 'Support analytics',
    text: 'How many complaints came in, how many were resolved, and what they were about.',
    points: ['Most common issues', 'Typical time to resolve', 'Who is waiting for a person now'],
    example: (
      <Sheet>
        <Slip paper="white">
          <SlipHead title="Common issues" stamp="Last 30 days" />
          <ul className="mt-4 space-y-3.5 text-[15px]">
            {([['Delivery', 9], ['Payment / refund', 6], ['Product quality', 3]] as const).map(([label, count]) => (
              <li key={label}>
                <p className="flex justify-between gap-4"><span>{label}</span><span className="font-semibold tabular-nums">{count}</span></p>
                <span aria-hidden="true" className="mt-1.5 block h-2 rounded-r bg-brand" style={{ width: `${(count / 9) * 100}%` }} />
              </li>
            ))}
          </ul>
        </Slip>
      </Sheet>
    ),
  },
  {
    id: 'webhooks', title: 'Connect your other tools', where: 'Webhooks, in the menu under your name',
    text: 'Send new orders, complaints and unsubscribes to any web address you choose.',
    points: ['Every message is signed', 'Failed deliveries are retried'],
    example: (
      <Sheet>
        <Slip paper="white">
          <SlipHead title="Sent to your address" stamp="Signed" />
          <Rows rows={[['New order', 'Delivered'], ['New complaint', 'Delivered'], ['Customer unsubscribed', 'Retrying']]} />
        </Slip>
      </Sheet>
    ),
  },
];

/** A numbered list inside a chat message. */
function Lines({ items }: { items: string[] }) {
  return <>{items.map((i) => <span key={i} className="block">{i}</span>)}</>;
}

/** Lines on a slip: a name, then its values on the right. */
function Rows({ rows }: { rows: string[][] }) {
  return (
    <ul className="mt-1 text-[15px] tabular-nums divide-y divide-dashed divide-line-strong">
      {rows.map(([name, ...values]) => (
        <li key={name} className="flex flex-wrap justify-between gap-x-4 py-2.5">
          <span className="font-medium">{name}</span>
          <span className="flex gap-4 text-muted">{values.map((v) => <span key={v} className="last:text-right last:min-w-[5.5rem]">{v}</span>)}</span>
        </li>
      ))}
    </ul>
  );
}

export default function FeaturesPage() {
  return (
    <PublicPage>
      <PageIntro title="What it does">{SHOPIFY_SOON ? 'Everything here is in the app today, except what is marked coming soon. Every account has all of it.' : 'Everything here is in the app today, and every account has all of it.'}</PageIntro>
      <div className="page lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-x-14">
        <OnThisPage items={FEATURES.map(({ id, title }) => ({ id, title }))} />
        <div className="divide-y divide-line">
          {FEATURES.map((f) => (
            <section
              key={f.id}
              id={f.id}
              aria-labelledby={`${f.id}-title`}
              className="scroll-mt-16 md:scroll-mt-[72px] py-12 lg:py-16 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-x-12 gap-y-8 xl:items-center"
            >
              <div>
                {f.soon && <p className="mb-3"><span className="stamp">Coming soon</span></p>}
                <h2 id={`${f.id}-title`} className="display text-[1.75rem] md:text-[2rem] leading-[1.15]">{f.title}</h2>
                <p className="mt-3 text-[17px] leading-7 text-muted max-w-[560px] text-pretty">{f.text}</p>
                <ul className="mt-5 space-y-3">
                  {f.points.map((p) => (
                    <li key={p} className="flex gap-3 text-ink">
                      <Check className="w-5 h-5 mt-0.5 shrink-0 text-brand-ink" />
                      {p}
                    </li>
                  ))}
                </ul>
                <p className="mt-6 text-[15px] text-muted">In the app: <span className="font-medium text-ink">{f.where}</span></p>
              </div>
              <ExamplePanel className="sm:min-h-[19rem]">{f.example}</ExamplePanel>
            </section>
          ))}
        </div>
      </div>
      <CTABand />
    </PublicPage>
  );
}
