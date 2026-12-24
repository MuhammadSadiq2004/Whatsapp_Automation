'use client'

import { useEffect, useState, type ComponentType } from 'react'
import Link from 'next/link'
import WhatsAppConnection from '@/components/WhatsAppConnection'
import CloudApiConnection from '@/components/CloudApiConnection'
import ChatbotInterface from '@/components/ChatbotInterface'
import { getUserEmail } from '@/lib/auth'
import { getDocuments, getProducts, getSessionStatus } from '@/lib/whatsappApi'
import { ArrowRight, Book, ChevronDown, Hand, MessageCircle, Package, QrCode, ShoppingBag, AlertTriangle, XCircle } from '@/components/Icons'
import { Badge, Card, CardHeader, PageHeader, Skeleton, cn } from '@/components/ui'

const HOW_IT_WORKS: { title: string; text: string; icon: ComponentType<{ className?: string }> }[] = [
  { icon: MessageCircle, title: 'Answers questions', text: 'From your products and knowledge base. If it doesn’t know, it says so instead of guessing.' },
  { icon: ShoppingBag, title: 'Takes orders', text: 'Sends a priced summary; the customer replies YES and the order lands in Orders.' },
  { icon: AlertTriangle, title: 'Records complaints', text: 'Each one becomes a ticket. Refunds and angry customers go straight to you.' },
  { icon: Hand, title: 'Hands over to you', text: 'Ask for a person and the bot stops replying; the chat waits in your Inbox.' },
  { icon: XCircle, title: 'Respects STOP', text: 'Customers who reply STOP get no more campaigns. START subscribes them again.' },
]

function KnowledgeLink({ href, icon: Icon, count, one, many, hint }: {
  href: string; icon: ComponentType<{ className?: string }>; count: number | null; one: string; many: string; hint: string
}) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-xl ring-1 ring-inset ring-line p-3.5 hover:bg-subtle transition-colors">
      <span className="w-9 h-9 rounded-lg bg-brand-soft text-brand-ink flex items-center justify-center shrink-0"><Icon className="w-[18px] h-[18px]" /></span>
      <span className="flex-1 min-w-0">
        {count === null ? <Skeleton className="h-4 w-24" /> : (
          <span className="block text-sm font-semibold text-ink">{count} {count === 1 ? one : many}</span>
        )}
        <span className="block text-xs text-muted">{hint}</span>
        {count === 0 && <span className="block mt-1.5"><Badge tone="warn">Add some</Badge></span>}
      </span>
      <ArrowRight className="w-4 h-4 text-faint group-hover:text-muted group-hover:translate-x-0.5 transition-all" />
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

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_420px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <CloudApiConnection userUuid={userUuid} />

          <Card>
            <button
              onClick={() => setShowDemo((v) => !v)}
              aria-expanded={showDemo}
              className="w-full flex items-center gap-3 p-5 text-left"
            >
              <span className="w-10 h-10 rounded-xl bg-subtle text-muted flex items-center justify-center shrink-0"><QrCode className="w-5 h-5" /></span>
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

          <Card>
            <CardHeader title="What your bot knows" description="The bot only answers from these, so keep them up to date." />
            <div className="px-5 pb-5 grid sm:grid-cols-2 gap-3">
              <KnowledgeLink href="/dashboard/products" icon={Package} count={counts?.products ?? null} one="product" many="products" hint="What it can sell, with prices" />
              <KnowledgeLink href="/dashboard/upload" icon={Book} count={counts?.files ?? null} one="knowledge file" many="knowledge files" hint="FAQs, delivery and refund policies" />
            </div>
          </Card>

          <Card>
            <CardHeader title="What the bot does" />
            <ul className="px-5 pb-5 grid sm:grid-cols-2 gap-x-6 gap-y-4">
              {HOW_IT_WORKS.map((step) => (
                <li key={step.title} className="flex gap-3">
                  <step.icon className="w-[18px] h-[18px] text-brand-ink shrink-0 mt-0.5" />
                  <span>
                    <span className="block text-sm font-medium text-ink">{step.title}</span>
                    <span className="block text-sm text-muted">{step.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="xl:sticky xl:top-0 min-w-0">
          {userUuid && <ChatbotInterface userUuid={userUuid} />}
        </div>
      </div>
    </div>
  )
}
