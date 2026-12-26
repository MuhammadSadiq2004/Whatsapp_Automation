import { pageMeta } from '@/lib/seo'
import type { ReactNode } from 'react'
import Faq from '../../components/Faq'
import OnThisPage from '../../components/OnThisPage'
import PublicPage, { PageIntro } from '../../components/PublicPage'
import Slip, { ExamplePanel, Sheet, SlipHead, type Paper } from '../../components/Slip'
import { ButtonLink } from '../../components/ui'
import { CONTACT } from '@/lib/contact'
import faq from '@/lib/faq.json'
import { SHOPIFY_SOON } from '@/lib/release'

export const metadata = pageMeta('/help', 'How to Set Up a WhatsApp Bot for Your Shop', 'Set up a WhatsApp bot in six steps: connect your number, add products, teach it your policies, test it, handle chats and send a campaign.')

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

// Shared with the support chat (backend/config/faq.json is the same file)
const FAQ = faq.groups.map((g) => ({ ...g, items: g.items.map((i) => ({ q: i.q, a: (SHOPIFY_SOON && 'soon' in i && i.soon) || i.a })) }))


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
