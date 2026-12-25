import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Faq from '../../components/Faq'
import OnThisPage from '../../components/OnThisPage'
import PublicPage, { PageIntro } from '../../components/PublicPage'
import Slip, { ExamplePanel, Sheet, SlipHead, type Paper } from '../../components/Slip'
import { ButtonLink } from '../../components/ui'
import { SHOPIFY_SOON } from '@/lib/release'

export const metadata: Metadata = { title: 'Setup guide' }

const STEPS: { id: string; title: string; text: string; points: string[]; href: string; link: string; optional?: boolean; paper?: Paper; aside: ReactNode }[] = [
  {
    id: 'connect', title: 'Connect your WhatsApp number',
    text: 'The bot then answers customers on that number.',
    points: ['Contact us, and we link your number to Karoobaat with you', 'Open WhatsApp & bot', 'Enter the Phone number ID and access token from that setup'],
    href: '/dashboard/chatbot?view=number', link: 'Open WhatsApp & bot',
    aside: <Note title="What you need" stamp="From Meta" items={['A number for your shop', 'The Phone number ID', 'An access token']} />,
  },
  {
    id: 'products', title: 'Add your products',
    text: 'Customers order by product name, and prices always come from this list.',
    points: ['Add products one by one on the Products page', 'Or give your website’s address and choose which products to import', 'Or upload a CSV or JSON file in Knowledge base. Each product needs a name and a price', 'With 9 or more products, click Categories so customers can browse by kind'],
    href: '/dashboard/products', link: 'Open Products',
    aside: <Table title="Your products" head={['name', 'price', 'stock']} rows={[['Classic Tee', '1500', '24'], ['Enamel Mug', '700', '6'], ['Canvas Tote', '900', '0']]} />,
  },
  {
    id: 'teach', title: 'Teach the bot about your shop',
    text: 'The bot answers from your files when customers ask.',
    points: ['Upload your FAQs, delivery and refund policies', 'When something changes, delete the old file and upload the new one'],
    href: '/dashboard/upload', link: 'Open Knowledge base',
    aside: <Note title="Files you can use" stamp="3 types" items={['PDF', 'Word', 'Text']} />,
  },
  {
    id: 'test', title: 'Try it in the test chat',
    text: 'Nothing is sent on WhatsApp or counted in your plan, and no orders are saved.',
    points: ['Open the test chat on the WhatsApp & bot page', 'Write as a customer: ask questions, place an order, make a complaint'],
    href: '/dashboard/chatbot', link: 'Open the test chat',
    aside: (
      <Note title="Things to write" stamp="Examples" items={['How long does delivery take?', '2 classic tees in large please', 'I was charged twice. I want a refund.']} />
    ),
  },
  {
    id: 'inbox', title: 'Handle what the bot can’t',
    text: 'Anyone who asks for a person, or is very unhappy, waits for you in the Inbox.',
    points: ['Look for the red badge in the menu', 'Complaints become tickets with a category and a priority', 'Reply yourself, then hand the chat back to the bot'],
    href: '/dashboard/inbox', link: 'Open Inbox', paper: 'pink',
    aside: (
      <Note title="Payment / refund" stamp="Needs you" items={['Charged twice and wants a refund', 'The bot is paused in this chat']} />
    ),
  },
  {
    id: 'campaign', title: 'Send a campaign', optional: true,
    text: 'Anyone who replies STOP is skipped.',
    points: ['Import customers who agreed to hear from you', 'Sync an approved Marketing template from Meta', 'Choose the template and send'],
    href: '/dashboard/campaigns', link: 'Open Campaigns', paper: 'blue',
    aside: <Table title="Your contacts" head={['phone', 'name', 'tags']} rows={[['+92 300 0000001', 'Ayesha', 'lahore'], ['+92 300 0000002', 'Bilal', 'new']]} />,
  },
]

function Note({ title, stamp, items }: { title: string; stamp?: string; items: string[] }) {
  return (
    <>
      <SlipHead title={title} stamp={stamp} />
      <ul className="mt-1 divide-y divide-dashed divide-line-strong text-[15px] leading-[22px]">
        {items.map((i) => <li key={i} className="py-2.5 last:pb-0">{i}</li>)}
      </ul>
    </>
  )
}

function Table({ title, head, rows }: { title: string; head: string[]; rows: string[][] }) {
  return (
    <table className="w-full text-left text-[15px] leading-[22px] tabular-nums">
      <caption className="mb-1 text-left"><SlipHead title={title} stamp="CSV" /></caption>
      <thead>
        <tr className="border-b border-line-strong">{head.map((h) => <th key={h} scope="col" className="py-2 pr-3 font-medium text-muted">{h}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-dashed divide-line-strong">
        {rows.map((r) => <tr key={r[0]}>{r.map((v) => <td key={v} className="py-2 pr-3 text-ink">{v}</td>)}</tr>)}
      </tbody>
    </table>
  )
}

const FAQ = [
  {
    title: 'Products and replies',
    items: [
      {
        q: 'Why does the bot say it doesn’t know?',
        a: 'It answers from your products and Knowledge base files. If neither covers the question, it says so instead of guessing. Upload a file with the answer.',
      },
      {
        q: 'How do customers see what I sell?',
        a: 'They ask, and the bot offers your categories. The customer replies with a number or a name and gets the products in it, a few at a time. This starts once you have at least 9 products in 2 or more categories. Set them with Categories on the Products page, by hand or with AI suggestions.',
      },
      {
        q: 'Can customers send a photo of what they want?',
        a: 'Yes, once you switch it on. Open Products, click Settings and turn on “Find products by picture”. The bot compares the customer’s photo with your product photos and sends the same product or similar ones. If nothing looks like it, it says so. Only products with a photo can be found. Each picture the bot answers counts as one message. Try it with the picture button in the test chat first: that’s free, up to 50 pictures a day.',
      },
      {
        q: 'What happens with voice messages?',
        a: 'AI writes them down and the bot answers them like typed messages. You can read what was said in the Inbox. If a recording can’t be understood, the bot asks the customer to send it again or type it.',
      },
    ],
  },
  {
    title: 'Orders and payments',
    items: [
      {
        q: 'How does a customer confirm an order?',
        a: 'The bot sends a priced summary and the customer replies YES. The order then appears in Orders, marked New. To message customers when you move an order along, open WhatsApp & bot and switch on “Tell customers when their order moves on” in the bot’s settings.',
      },
      {
        q: 'Can I get an alert when an order arrives?',
        a: 'Yes. Open the menu under your name, choose “Alerts on this device” and turn them on. You get a notification for each new order and each customer who needs a person, also while Karoobaat is closed. Do this on every phone or computer that should get them. On an iPhone, first add Karoobaat to your Home Screen from Safari’s Share menu and open it from there.',
      },
      {
        q: 'How do customers pay?',
        a: 'Open WhatsApp & bot, switch on “Send my payment details after each order” and write down your Easypaisa, JazzCash or bank details. The bot sends them after an order and asks for a screenshot. It appears with the order in Orders. Check in your own account that the money arrived, then choose “Payment received” or “Not received”. The bot never marks an order as paid by itself.',
      },
      {
        q: 'How do I send a tracking number?',
        a: 'In Orders, click “Send out for delivery” and paste the number from your courier. The customer gets it on WhatsApp if they wrote to you in the last 24 hours.',
      },
    ],
  },
  {
    title: 'Connections and campaigns',
    items: [
      {
        q: 'Can I connect my Shopify shop?',
        a: `${SHOPIFY_SOON ? 'Soon. You will be able to open Products, click Shopify and approve the connection.' : 'Yes. Open Products, click Shopify and approve the connection.'} Products, prices and stock are then copied from Shopify, and WhatsApp orders are created there.`,
      },
      {
        q: 'What is the QR code connection?',
        a: 'A demo that links a personal WhatsApp. It is unofficial and can get a number banned, so use the Business number connection for real customers. To unlink it, open WhatsApp & bot and click Disconnect.',
      },
      {
        q: 'Why can’t I write my own campaign text?',
        a: 'WhatsApp only allows promotional messages through templates Meta has approved. Create one in WhatsApp Manager, then open Templates from the Campaigns page and click Sync from Meta.',
      },
      {
        q: 'Can other tools get my orders and complaints?',
        a: 'Yes. A webhook sends events to a web address. Open the menu under your name, choose Webhooks, add the address from your CRM, helpdesk, Zapier or Make, and pick the events to send.',
      },
    ],
  },
  {
    title: 'Your plan',
    items: [
      {
        q: 'What counts as a message?',
        a: 'Each answer from the bot counts as one, whether the customer sent a text, a voice message or a picture. So does each campaign message and each reminder about an unconfirmed order. Your own replies, order updates and the test chat are free. If the bot can’t open a picture or understand a recording, that isn’t counted.',
      },
      {
        q: 'Does Meta charge me for WhatsApp messages too?',
        a: 'Yes, on the official connection. That bill comes from Meta and is separate from your plan. Each number gets 1,000 free replies and order updates a month, and Meta charges for each one after that. Campaign messages are charged from the first one. Add a payment method in WhatsApp Manager, or Meta stops delivering your replies when the free ones are used up. Plan and billing shows how many you have used this month.',
      },
      {
        q: 'What happens when my free trial or plan runs out?',
        a: 'The bot and campaigns pause. Customers’ messages still arrive in your Inbox and you can answer them yourself, but voice messages aren’t written down and the bot doesn’t look at pictures until the plan starts again. Nothing is deleted.',
      },
      {
        q: 'How do I pay for a plan?',
        a: 'Open the menu under your name and choose Plan and billing. Pick a plan, add a promo code if you have one, send the money to the account shown there and upload a screenshot. We check it by hand and then start your plan for one month. It does not renew by itself.',
      },
    ],
  },
]

const CONTACT = [
  { label: 'Email us', href: 'mailto:ijazabd41@gmail.com' },
  { label: 'Message us on WhatsApp', href: 'https://wa.me/923082952571' },
]

const SECTIONS = [
  ...STEPS.map(({ id, title }) => ({ id, title })),
  { id: 'questions', title: 'Common questions' },
  { id: 'contact', title: 'Still stuck?' },
]

const SECTION = 'scroll-mt-16 md:scroll-mt-[72px] py-12 lg:py-14'
const HEADING = 'display text-[1.625rem] md:text-[1.875rem] leading-[1.15]'

export default function HelpPage() {
  return (
    <PublicPage>
      <PageIntro title="Set up your bot">Six steps, from connecting your number to your first campaign. You can stop after step 5 if you only want the bot.</PageIntro>

      <div className="page lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-x-14">
        <OnThisPage items={SECTIONS} />
        <div className="divide-y divide-line">
          {STEPS.map((step, i) => (
            <section key={step.id} id={step.id} aria-labelledby={`${step.id}-title`} className={`${SECTION} grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-x-12 gap-y-8 xl:items-center`}>
              <div>
                <p className="flex items-center gap-3 text-[15px] font-medium text-muted">
                  Step {i + 1}
                  {step.optional && <span className="stamp">Optional</span>}
                </p>
                <h2 id={`${step.id}-title`} className={`mt-1.5 ${HEADING}`}>{step.title}</h2>
                <p className="mt-3 text-[17px] leading-7 text-muted max-w-[560px] text-pretty">{step.text}</p>
                <ul className="mt-5 space-y-2.5 list-disc pl-5 marker:text-brand text-ink max-w-[560px]">
                  {step.points.map((p) => <li key={p} className="pl-1 text-pretty">{p}</li>)}
                </ul>
                <ButtonLink href={step.href} className="mt-6">{step.link}</ButtonLink>
              </div>
              <ExamplePanel className="sm:min-h-[19rem]"><Sheet><Slip paper={step.paper || 'white'}>{step.aside}</Slip></Sheet></ExamplePanel>
            </section>
          ))}

          <section id="questions" aria-labelledby="questions-title" className={SECTION}>
            <h2 id="questions-title" className={HEADING}>Common questions</h2>
            {FAQ.map((g) => (
              <div key={g.title} className="mt-8 first-of-type:mt-6">
                <h3 className="mb-3 text-lg font-semibold text-ink">{g.title}</h3>
                <Faq items={g.items} />
              </div>
            ))}
          </section>

          <section id="contact" aria-labelledby="contact-title" className={SECTION}>
            <h2 id="contact-title" className={HEADING}>Still stuck?</h2>
            <p className="mt-3 text-[17px] leading-7 text-muted">Contact us by email or WhatsApp, including if you forgot your password.</p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              {CONTACT.map((c) => <ButtonLink key={c.href} external href={c.href} size="lg">{c.label}</ButtonLink>)}
            </div>
          </section>
        </div>
      </div>
    </PublicPage>
  )
}
