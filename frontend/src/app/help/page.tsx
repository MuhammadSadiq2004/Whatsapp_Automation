import Link from 'next/link'
import Header from '../../components/Header'
import Footer from '../../components/Footer'

const STEPS = [
  {
    title: 'Connect your WhatsApp number',
    text: 'On Chatbot & WhatsApp, enter the Phone number ID and access token from Meta. The bot then answers customers on that number.',
    href: '/dashboard/chatbot',
    link: 'Open Chatbot & WhatsApp',
  },
  {
    title: 'Add your products',
    text: 'Add them one by one, or upload a CSV with name, price and stock columns. Customers order by product name and prices always come from this list.',
    href: '/dashboard/products',
    link: 'Open Products',
  },
  {
    title: 'Teach the bot about your shop',
    text: 'Upload your FAQs, delivery and refund policies as PDF, Word or text files. The bot quotes them when customers ask.',
    href: '/dashboard/upload',
    link: 'Open Knowledge Base',
  },
  {
    title: 'Try it in the test chat',
    text: 'Write as a customer on the Chatbot page: ask questions, place an order, make a complaint. Nothing is sent or saved.',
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
    a: 'It only answers from your products and Knowledge Base files, so it never makes things up. Upload a file that covers the question.',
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
    a: 'Yes. On Webhooks, add your CRM, helpdesk, Zapier or Make URL and pick the events to send.',
  },
]

export default function HelpPage() {
  return (
    <div className="App">
      <Header />
      <main className="pt-20 min-h-screen bg-subtle">
        <section className="py-16">
          <div className="container mx-auto px-4 max-w-4xl">
            <div className="mb-10">
              <h1 className="text-4xl md:text-5xl font-bold text-ink mb-3">Help &amp; Support</h1>
              <p className="text-lg text-muted">Get your WhatsApp bot running in six steps.</p>
            </div>

            <ol className="space-y-3 mb-12">
              {STEPS.map((step, i) => (
                <li key={step.title} className="bg-surface rounded-xl p-5 border border-line flex gap-4">
                  <span className="w-8 h-8 shrink-0 bg-brand-soft text-brand-ink rounded-full flex items-center justify-center font-bold">
                    {i + 1}
                  </span>
                  <div>
                    <h2 className="text-ink font-semibold mb-1">{step.title}</h2>
                    <p className="text-muted text-sm mb-2">{step.text}</p>
                    <Link href={step.href} className="text-sm text-brand-ink hover:underline">
                      {step.link} →
                    </Link>
                  </div>
                </li>
              ))}
            </ol>

            <h2 className="text-2xl font-bold text-ink mb-4">Common questions</h2>
            <div className="space-y-2 mb-12">
              {FAQ.map((item) => (
                <details key={item.q} className="group bg-surface rounded-xl border border-line px-5 py-4">
                  <summary className="cursor-pointer text-ink font-medium list-none flex justify-between gap-4">
                    {item.q}
                    <span className="text-faint group-open:rotate-45 transition-transform" aria-hidden>+</span>
                  </summary>
                  <p className="text-muted text-sm mt-2">{item.a}</p>
                </details>
              ))}
            </div>

            <div id="contact" className="bg-surface rounded-xl p-8 border border-line scroll-mt-24">
              <h2 className="text-2xl font-bold text-ink mb-2">Still need help?</h2>
              <p className="text-muted mb-6">Contact us by email or WhatsApp, including if you forgot your password.</p>
              <div className="flex flex-col sm:flex-row gap-4">
                <a
                  href="mailto:mstariq.bese23seecs@seecs.edu.pk"
                  className="px-6 py-3 bg-brand text-white rounded-lg hover:bg-brand-strong transition-colors text-center"
                >
                  Email Support
                </a>
                <a
                  href="https://wa.me/923082952571"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-3 bg-surface text-ink ring-1 ring-inset ring-line-strong rounded-lg hover:bg-subtle transition-colors text-center"
                >
                  WhatsApp Support
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}
