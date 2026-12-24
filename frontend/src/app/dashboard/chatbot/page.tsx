'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import WhatsAppConnection from '@/components/WhatsAppConnection'
import CloudApiConnection from '@/components/CloudApiConnection'
import ChatbotInterface from '@/components/ChatbotInterface'
import BotSettings from '@/components/BotSettings'
import { getUserEmail } from '@/lib/auth'
import { getDocuments, getProducts, getSessionStatus } from '@/lib/whatsappApi'
import { ArrowRight, ChevronDown } from '@/components/Icons'
import { Badge, Card, PageHeader, Skeleton, cn } from '@/components/ui'

const BEHAVIOUR = [
  { title: 'Answers questions', text: 'From your products and knowledge base. If the answer isn’t there, it says so.' },
  { title: 'Takes orders', text: 'Asks where to deliver, then sends a priced summary. When the customer confirms, the order appears in Orders.' },
  { title: 'Shows products', text: 'Sends the photo, price and description of what a customer asks about, if the product has a picture link.' },
  { title: 'Follows up on orders', text: 'Customers can ask where their order is. The bot answers from the status you set.' },
  { title: 'Records complaints', text: 'Refunds and payment problems go straight to you.' },
  { title: 'Hands over to you', text: 'When a customer asks for a person, the bot stops replying and the chat waits in your Inbox.' },
  { title: 'Respects STOP', text: 'Customers who reply STOP get no more campaigns. START subscribes them again.' },
]

function KnowledgeLink({ href, count, one, many, hint }: { href: string; count: number | null; one: string; many: string; hint: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 py-3 hover:text-brand-ink transition-colors">
      <span className="flex-1 min-w-0">
        {count === null ? <Skeleton className="h-5 w-24" /> : <span className="block text-sm font-medium">{count} {count === 1 ? one : many}</span>}
        <span className="block text-[13px] text-muted">{hint}</span>
      </span>
      {count === 0 && <Badge tone="warn">Add some</Badge>}
      <ArrowRight className="w-4 h-4 text-faint" />
    </Link>
  )
}

export default function ChatbotPage() {
  const [userUuid] = useState(() => getUserEmail())
  const [counts, setCounts] = useState<{ products: number; files: number } | null>(null)
  const [showDemo, setShowDemo] = useState(false)

  useEffect(() => {
    if (!userUuid) return
    Promise.all([getProducts(userUuid), getDocuments(userUuid)])
      .then(([p, d]) => setCounts({ products: p.data.length, files: d.data.filter((x) => x.status === 'completed').length }))
      .catch(() => setCounts({ products: 0, files: 0 }))
    // Open the demo section only if a QR-linked session is already connected
    // (opening it starts a session, which should be the user's choice)
    getSessionStatus(userUuid)
      .then((r) => { if (r.success && r.data?.whatsapp_number) setShowDemo(true) })
      .catch(() => {})
  }, [userUuid])

  return (
    <div>
      <PageHeader
        title="WhatsApp & bot"
        description="Connect your number, then try the bot yourself before customers do."
      />

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_400px] gap-8 items-start">
        <div className="space-y-8 min-w-0">
          <CloudApiConnection userUuid={userUuid} />

          <Card>
            <button
              onClick={() => setShowDemo((v) => !v)}
              aria-expanded={showDemo}
              className="w-full flex items-center gap-3 p-5 text-left"
            >
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-2 flex-wrap">
                  <span className="text-[15px] font-semibold text-ink">Demo: link a personal WhatsApp</span>
                  <Badge tone="warn">Testing only</Badge>
                </span>
                <span className="block text-sm text-muted mt-0.5">Unofficial and can get a number banned. Never use it for real customers.</span>
              </span>
              <ChevronDown className={cn('w-5 h-5 text-faint transition-transform', showDemo && 'rotate-180')} />
            </button>
            {showDemo && userUuid && (
              <div className="px-5 pb-5">
                <WhatsAppConnection userUuid={userUuid} />
              </div>
            )}
          </Card>

          {userUuid && <BotSettings userUuid={userUuid} />}

          <section aria-labelledby="knows">
            <h2 id="knows" className="font-semibold text-ink">What it knows</h2>
            <p className="text-sm text-muted">The bot answers only from these, so keep them up to date.</p>
            <div className="mt-3 border-y border-line divide-y divide-line">
              <KnowledgeLink href="/dashboard/products" count={counts?.products ?? null} one="product" many="products" hint="What it can sell, with prices" />
              <KnowledgeLink href="/dashboard/upload" count={counts?.files ?? null} one="knowledge file" many="knowledge files" hint="FAQs, delivery and refund policies" />
            </div>
          </section>

          <section aria-labelledby="does">
            <h2 id="does" className="font-semibold text-ink">What it does</h2>
            <dl className="mt-3 space-y-3 text-sm">
              {BEHAVIOUR.map((b) => (
                <div key={b.title} className="grid sm:grid-cols-[10rem_minmax(0,1fr)] gap-x-4">
                  <dt className="font-medium text-ink">{b.title}</dt>
                  <dd className="text-muted">{b.text}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <div className="xl:sticky xl:top-8 min-w-0">
          {userUuid && <ChatbotInterface userUuid={userUuid} />}
        </div>
      </div>
    </div>
  )
}
