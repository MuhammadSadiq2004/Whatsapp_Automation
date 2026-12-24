import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Bubble from '../../components/Bubble';
import CTABand from '../../components/CTABand';
import OrderSlip from '../../components/OrderSlip';
import PublicPage, { PageIntro } from '../../components/PublicPage';
import Slip, { SlipHead } from '../../components/Slip';

export const metadata: Metadata = { title: 'Features' };

// Only list what the app really does. Update this page when features change.
const FEATURES: { title: string; text: string; where: string; points: string[]; example?: ReactNode }[] = [
  {
    title: 'Answer customers', where: 'WhatsApp & bot',
    text: 'The bot replies on your WhatsApp number using your products and the files you upload.',
    points: ['Says so when the answer isn’t in your information', 'Replies in the customer’s language', 'Sends product photos with the price', 'Friendly, professional, casual or brief'],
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
    title: 'Take orders', where: 'Orders',
    text: 'Customers order in the chat. The bot asks where to deliver, sends a priced summary, and places the order when they confirm.',
    points: ['Totals always use the prices you set', 'New, confirmed, preparing, completed or cancelled', 'Copy an order’s details for your courier'],
    example: <div className="-rotate-2 max-w-sm mx-auto"><OrderSlip /></div>,
  },
  {
    title: 'Step in when it matters', where: 'Inbox',
    text: 'Refunds, payment problems and anyone who asks for a person wait for you, and the bot stops replying in that chat.',
    points: ['Chats that need you come first', 'Each complaint has a category and a priority', 'Take over any chat, then hand it back'],
    example: (
      <div className="rotate-1 max-w-sm mx-auto">
        <Slip paper="pink">
          <SlipHead title="Payment / refund" stamp="High priority" />
          <p className="mt-3 text-[15px]">Paid twice for the same order and wants a refund. The bot is paused in this chat.</p>
        </Slip>
      </div>
    ),
  },
  {
    title: 'Keep the bot’s information right', where: 'Products and Knowledge base',
    text: 'Prices, stock and descriptions in one list. FAQs, delivery and refund policies as files.',
    points: ['Add products by hand, or import CSV or JSON', 'Upload PDF, Word and text files', 'Delete a file and the bot stops using it'],
  },
  {
    title: 'Send offers', where: 'Campaigns, Contacts and Templates',
    text: 'Send a template Meta has approved to customers who agreed to hear from you.',
    points: ['Pause, resume or cancel while it sends', 'See sent, delivered, read and failed counts', 'STOP unsubscribes a customer automatically'],
  },
  {
    title: 'See what customers need', where: 'Support analytics',
    text: 'How many complaints came in, how many were resolved, and what they were about.',
    points: ['Most common issues', 'Typical time to resolve', 'Who is waiting for a person now'],
  },
  {
    title: 'Connect your other tools', where: 'Webhooks',
    text: 'Send new orders, complaints and opt-outs to any web address you choose.',
    points: ['Every message is signed', 'Failed deliveries are retried'],
  },
];

function Points({ feature }: { feature: (typeof FEATURES)[number] }) {
  return (
    <>
      <ul className="mt-5 space-y-2 list-disc pl-5 marker:text-brand text-ink">
        {feature.points.map((p) => <li key={p}>{p}</li>)}
      </ul>
      <p className="text-sm text-muted mt-4">In the app: <span className="text-ink font-medium">{feature.where}</span></p>
    </>
  );
}

export default function FeaturesPage() {
  return (
    <PublicPage>
      <PageIntro title="What it does">Everything here is in the app today, and every account has all of it.</PageIntro>
      <ul className="page pt-6 md:pt-10">
        {FEATURES.filter((f) => f.example).map((f) => (
          <li key={f.title} className="py-10 md:py-14 grid md:grid-cols-2 gap-8 md:gap-16 items-center">
            <div>
              <h2 className="display text-[1.75rem] lg:text-4xl leading-[1.1]">{f.title}</h2>
              <p className="text-[17px] leading-7 text-muted mt-3 max-w-[460px] text-pretty">{f.text}</p>
              <Points feature={f} />
            </div>
            <div className="rounded-xl border border-line bg-canvas px-5 py-10 sm:px-10 md:min-h-[21rem] flex flex-col justify-center">{f.example}</div>
          </li>
        ))}
      </ul>
      <div className="bg-canvas border-t border-line">
        <ul className="page section-y grid md:grid-cols-2 gap-x-16 gap-y-10">
          {FEATURES.filter((f) => !f.example).map((f) => (
            <li key={f.title} className="border-t border-line-strong pt-5">
              <h2 className="display text-[22px]">{f.title}</h2>
              <p className="text-muted mt-2 max-w-md text-pretty">{f.text}</p>
              <Points feature={f} />
            </li>
          ))}
        </ul>
      </div>
      <CTABand />
    </PublicPage>
  );
}
