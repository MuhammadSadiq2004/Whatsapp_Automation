import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import PublicPage, { PageIntro } from '../../components/PublicPage';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What Karoobaat stores, who it is shared with, and how to have it deleted.',
};

// Change this date whenever the text below changes.
const UPDATED = '26 December 2026';
const EMAIL = 'ijazabd41@gmail.com';
const Email = () => <a href={`mailto:${EMAIL}`} className="link break-words">{EMAIL}</a>;

const Points = ({ items }: { items: ReactNode[] }) => (
  <ul className="list-disc pl-5 space-y-2.5 marker:text-muted">
    {items.map((item, i) => <li key={i} className="pl-1">{item}</li>)}
  </ul>
);

const Named = ({ items }: { items: [string, ReactNode][] }) => (
  <dl className="border-y border-line divide-y divide-line">
    {items.map(([name, text]) => (
      <div key={name} className="py-4">
        <dt className="font-semibold text-ink">{name}</dt>
        <dd className="mt-1">{text}</dd>
      </div>
    ))}
  </dl>
);

const SECTIONS: { id: string; title: string; body: ReactNode }[] = [
  {
    id: 'who',
    title: 'Who this is about',
    body: (
      <>
        <p>Karoobaat is a tool that businesses use to answer their customers on WhatsApp. This policy covers two groups of people:</p>
        <Points items={[
          <><strong className="text-ink">Businesses</strong> that have a Karoobaat account.</>,
          <><strong className="text-ink">Customers</strong> who send WhatsApp messages to one of those businesses.</>,
        ]} />
        <p>
          The business decides why it talks to its customers and what it does with their details. We store and process
          customer data for the business, so it can answer messages and take orders.
        </p>
      </>
    ),
  },
  {
    id: 'business-data',
    title: 'What we store about businesses',
    body: (
      <Points items={[
        'Your name, email address, phone number and business name. Your password is stored only as a hash, which can’t be read back. If you sign in with Google, Google gives us your name and email address.',
        'Your products, uploaded documents, bot settings, message templates and campaigns.',
        'What is needed to connect your WhatsApp number. If you use the official WhatsApp API, your access token is stored encrypted.',
        'If you connect a Shopify shop: its name, address, currency, country and products, and an encrypted access token.',
        'Your plan, how many messages you have used, and your payments to us, including any payment screenshot you upload.',
        'The WhatsApp numbers that have used a free trial, so that each number gets only one.',
      ]} />
    ),
  },
  {
    id: 'customer-data',
    title: 'What we store about customers',
    body: (
      <>
        <Points items={[
          'Phone number and WhatsApp name, and any tags the business adds.',
          'The messages between the customer and the business. Voice messages are written down as text, and we don’t keep the recording.',
          'Orders: items, prices, delivery address, delivery details and payment status.',
          'Pictures a customer sends while an order is waiting for payment, because they are treated as proof of payment. We don’t keep other pictures.',
          'Complaints and how they were resolved, the language the customer writes in, and whether a message sounds unhappy, so a person can step in.',
          'Whether the customer agreed to receive offers, and when they stopped them.',
        ]} />
        <p>A business can also upload a list of its own contacts. It must have those people’s permission before sending them offers.</p>
      </>
    ),
  },
  {
    id: 'use',
    title: 'What we use it for',
    body: (
      <>
        <Points items={[
          'Answering customers, taking orders and sending order updates.',
          'Showing the business its chats, orders, complaints and reports.',
          'Sending offers that the business writes. A customer who writes to a business is signed up for its offers until they reply STOP. Contacts that a business uploads get offers only if it confirms they agreed.',
          'Counting messages for billing, and keeping the service working and safe from misuse.',
        ]} />
        <p>We don’t sell personal data, and we don’t use it to show ads.</p>
      </>
    ),
  },
  {
    id: 'ai',
    title: 'Automatic replies',
    body: (
      <p>
        Many replies are written by an AI, not a person, and they can contain mistakes. A customer can ask for a person at any time.
        The bot then stops, and the chat waits for the business.
      </p>
    ),
  },
  {
    id: 'sharing',
    title: 'Who else receives data',
    body: (
      <>
        <p>We use these companies to run Karoobaat. Each gets only what its part needs, and handles it under its own terms.</p>
        <Named items={[
          ['Meta (WhatsApp)', 'Carries every message between customers and businesses.'],
          ['Google (Gemini)', 'Writes the bot’s replies and turns voice messages into text. It receives customer messages, recent chat and order details, recordings, and the business’s products and policies. It receives customers’ pictures only if the business switched on finding products by picture. It also receives what you write in the “Ask us” chat on this website. We don’t store that chat: it stays in your browser until you close the tab.'],
          ['Supabase', 'Stores our database and payment screenshots, checks passwords and sends password reset emails, in Ireland.'],
          ['Railway', 'Runs our server, in the Netherlands, and stores the WhatsApp login of numbers connected with a QR code.'],
          ['Vercel', 'Delivers this website.'],
          ['The maker of your browser', 'Only if you turn on alerts. Google, Apple, Mozilla or Microsoft carries them to your device, encrypted so that it can’t read them.'],
          ['Shopify', 'Only if the business connected its shop. Receives its orders, with the customer’s name, number and address.'],
        ]} />
        <p>
          A business can also send its Karoobaat data to its own systems. We may have to share data when the law requires it.
          These companies may handle data in countries other than yours.
        </p>
      </>
    ),
  },
  {
    id: 'safety',
    title: 'How we protect it',
    body: (
      <p>
        Data travels over encrypted connections, and each business can see only its own data. The few people who run Karoobaat can reach
        stored data when they need to fix a problem or answer a request. No system is perfectly safe. If a leak affects your data, we will
        tell the business concerned.
      </p>
    ),
  },
  {
    id: 'keeping',
    title: 'How long we keep it',
    body: (
      <p>
        We keep data while the business has an account, because it needs its chats and orders. Nothing is deleted automatically after a set time.
        When we are asked to delete data, we do it as described below. We may keep payment records for longer if the law requires it.
      </p>
    ),
  },
  {
    id: 'delete',
    title: 'How to have data deleted',
    body: (
      <>
        <Points items={[
          <><strong className="text-ink">Businesses:</strong> email <Email /> from your account’s address and ask us to delete your account. We delete it with its chats, contacts, orders and files.</>,
          <><strong className="text-ink">Customers:</strong> ask the business you wrote to, or email <Email /> with the name of the business and your WhatsApp number. We may ask you to show that the number is yours.</>,
        ]} />
        <p>
          We finish within 30 days and tell you when it’s done. You can ask in the same way to see your data, get a copy or correct it.
          Messages in your own WhatsApp stay there until you delete them.
        </p>
      </>
    ),
  },
  {
    id: 'stop',
    title: 'Stopping offers',
    body: <p>Reply STOP to any business that uses Karoobaat, and it can’t send you more offers through Karoobaat. You can still write to it and get answers about your orders.</p>,
  },
  {
    id: 'browser',
    title: 'What this website keeps in your browser',
    body: <p>Your login, and choices such as dark mode or alerts. We don’t use advertising or tracking cookies.</p>,
  },
  {
    id: 'changes',
    title: 'Changes and questions',
    body: (
      <p>
        When this policy changes, we update the date at the top of this page. For any question about your data, email <Email /> or see
        our <Link href="/help#contact" className="link">contact details</Link>.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <PublicPage>
      <PageIntro title="Privacy policy">
        What Karoobaat stores, who it is shared with, and how to have it deleted. Last updated {UPDATED}.
      </PageIntro>
      <div className="page py-4 lg:py-6 divide-y divide-line">
        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-16 md:scroll-mt-[72px] py-8 lg:py-10 grid lg:grid-cols-[18rem_minmax(0,1fr)] gap-x-12 gap-y-4">
            <h2 id={`${s.id}-title`} className="text-xl font-semibold leading-7 text-ink text-balance">{s.title}</h2>
            <div className="max-w-[660px] space-y-4 text-[17px] leading-7 text-muted text-pretty">{s.body}</div>
          </section>
        ))}
      </div>
    </PublicPage>
  );
}
