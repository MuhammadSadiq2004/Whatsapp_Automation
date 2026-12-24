import type { Metadata } from 'next'
import Link from 'next/link'
import Faq from '../../components/Faq'
import PublicPage, { PageIntro } from '../../components/PublicPage'
import { ButtonLink } from '../../components/ui'

export const metadata: Metadata = { title: 'Setup guide' }

const STEPS = [
  {
    title: 'Connect your WhatsApp number',
    text: 'On WhatsApp & bot, enter the Phone number ID and access token from Meta. You need a WhatsApp Business account; the page shows where to find both. The bot then answers customers on that number.',
    href: '/dashboard/chatbot',
    link: 'Open WhatsApp & bot',
  },
  {
    title: 'Add your products',
    text: 'Add them one by one, or upload a CSV with name, price and stock columns. Customers order by product name and prices always come from this list.',
    href: '/dashboard/products',
    link: 'Open Products',
  },
  {
    title: 'Teach the bot about your shop',
    text: 'Upload your FAQs, delivery and refund policies as PDF, Word or text files. The bot answers from them when customers ask.',
    href: '/dashboard/upload',
    link: 'Open Knowledge base',
  },
  {
    title: 'Try it in the test chat',
    text: 'Write as a customer on the WhatsApp & bot page: ask questions, place an order, make a complaint. Nothing is sent on WhatsApp, and no orders are saved.',
    href: '/dashboard/chatbot',
    link: 'Open the test chat',
  },
  {
    title: 'Handle what the bot can’t',
    text: 'Complaints become tickets. Anyone who asks for a person, or is very unhappy, waits for you in the Inbox with a red badge in the menu.',
    href: '/dashboard/inbox',
    link: 'Open Inbox',
  },
  {
    title: 'Send a campaign',
    text: 'Import customers who agreed to hear from you, sync an approved Marketing template from Meta, then send. Anyone who replies STOP is skipped.',
    href: '/dashboard/campaigns',
    link: 'Open Campaigns',
  },
]

const FAQ = [
  {
    q: 'Why does the bot say it doesn’t know?',
    a: 'It answers from your products and Knowledge base files. If neither covers the question, it says so instead of guessing. Upload a file with the answer.',
  },
  {
    q: 'How does a customer confirm an order?',
    a: 'The bot sends a priced summary and the customer replies YES. The order then appears in Orders, marked New.',
  },
  {
    q: 'Why can’t I write my own campaign text?',
    a: 'WhatsApp only allows promotional messages through templates Meta has approved. Create one in WhatsApp Manager, then click Sync from Meta on the Templates page.',
  },
  {
    q: 'What is the QR code connection?',
    a: 'A demo that links a personal WhatsApp. It is unofficial and can get a number banned, so use the Business number connection for real customers.',
  },
  {
    q: 'Can other tools get my orders and complaints?',
    a: 'Yes. A webhook sends events to a web address. On Webhooks, add the address from your CRM, helpdesk, Zapier or Make, and pick the events to send.',
  },
]

const CONTACT = [
  { label: 'Email us', href: 'mailto:mstariq.bese23seecs@seecs.edu.pk' },
  { label: 'Message us on WhatsApp', href: 'https://wa.me/923082952571' },
]

export default function HelpPage() {
  return (
    <PublicPage>
      <PageIntro title="Set up your bot">Six steps, from connecting your number to your first campaign. You can stop after step 5 if you only want the bot.</PageIntro>

      <div className="page divide-y divide-line">
        <ol className="py-6 md:py-10">
          {STEPS.map((step, i) => (
            <li key={step.title} className="py-7 grid grid-cols-[2.5rem_minmax(0,1fr)] md:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1.6fr)] border-b border-dashed border-line-strong last:border-0 gap-x-5 md:gap-x-10 gap-y-2">
              <span className="display text-[32px] md:text-4xl leading-none tabular-nums" aria-hidden="true">{i + 1}</span>
              <h2 className="display text-lg md:text-[22px] md:pt-1">{step.title}</h2>
              <div className="col-start-2 md:col-start-3 md:pt-1">
                <p className="text-muted text-pretty">{step.text}</p>
                <Link href={step.href} className="link inline-block mt-2">{step.link}</Link>
              </div>
            </li>
          ))}
        </ol>

        <section className="py-12 md:py-16 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-6 lg:gap-16">
          <h2 className="display text-[22px] md:text-2xl">Common questions</h2>
          <Faq items={FAQ} />
        </section>

        <section id="contact" className="py-12 md:py-16 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-6 lg:gap-16 scroll-mt-16 md:scroll-mt-[72px]">
          <h2 className="display text-[22px] md:text-2xl">Still stuck?</h2>
          <div>
            <p className="text-muted">Contact us by email or WhatsApp, including if you forgot your password.</p>
            <div className="mt-5 flex flex-col sm:flex-row gap-3">
              {CONTACT.map((c) => <ButtonLink key={c.href} external href={c.href} size="lg">{c.label}</ButtonLink>)}
            </div>
          </div>
        </section>
      </div>
    </PublicPage>
  )
}
