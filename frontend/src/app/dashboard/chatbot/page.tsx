'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import WhatsAppConnection from '@/components/WhatsAppConnection'
import CloudApiConnection from '@/components/CloudApiConnection'
import ChatbotInterface from '@/components/ChatbotInterface'
import BotSettings from '@/components/BotSettings'
import { getUserEmail } from '@/lib/auth'
import { getSessionStatus } from '@/lib/whatsappApi'
import { ChevronDown } from '@/components/Icons'
import PlusMinus from '@/components/PlusMinus'
import { Badge, Card, PageHeader, Segmented, cn } from '@/components/ui'

const BEHAVIOUR = [
  { title: 'Answers questions', text: 'From your products and knowledge base. If the answer isn’t there, it says so.' },
  { title: 'Understands voice', text: 'Voice messages are written down by AI and answered like typed ones. You can read them in the Inbox.' },
  { title: 'Takes orders', text: 'Asks where to deliver, then sends a priced summary. When the customer confirms, the order appears in Orders.' },
  { title: 'Shows products', text: 'Sends the photo, price and description of what a customer asks about, if the product has a picture link.' },
  { title: 'Speaks their language', text: 'Order messages are in English, Urdu or Roman Urdu, like the customer writes.' },
  { title: 'Collects screenshots', text: 'If you switch on payment details, the bot sends them after an order. The customer’s screenshot waits in Orders for you to check.' },
  { title: 'Follows up on orders', text: 'Customers can ask where their order is. The bot answers from the status and tracking number you set.' },
  { title: 'Records complaints', text: 'Refunds and payment problems go straight to you.' },
  { title: 'Hands over to you', text: 'When a customer asks for a person, the bot stops replying and the chat waits in your Inbox.' },
  { title: 'Respects STOP', text: 'Customers who reply STOP get no more campaigns. START subscribes them again.' },
]

type View = 'bot' | 'number'

function BotAndNumber() {
  const router = useRouter()
  // In the address, so other pages can link straight to the number
  const view: View = useSearchParams().get('view') === 'number' ? 'number' : 'bot'
  const [userUuid] = useState(() => getUserEmail())
  const [showDemo, setShowDemo] = useState(false)

  useEffect(() => {
    if (!userUuid) return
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
        description={view === 'number' ? 'The number customers write to.' : 'Choose how the bot talks, then try it in the test chat before customers do.'}
        actions={
          <Segmented<View>
            label="Show"
            value={view}
            onChange={(v) => router.replace(v === 'number' ? '/dashboard/chatbot?view=number' : '/dashboard/chatbot', { scroll: false })}
            items={[{ value: 'bot', label: 'Bot' }, { value: 'number', label: 'WhatsApp number' }]}
          />
        }
      />

      {/* Both stay mounted, so switching keeps unsaved settings and the test chat */}
      <div hidden={view !== 'number'}>
        <div className="max-w-3xl space-y-8">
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
        </div>
      </div>

      <div hidden={view !== 'bot'}>
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_400px] gap-8 items-start">
          <div className="space-y-8 min-w-0">
            {userUuid && <BotSettings userUuid={userUuid} />}

            <details className="faq group border-y border-line">
              <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-4 py-3.5 font-semibold text-ink focus-visible:-outline-offset-2">
                What the bot does on its own
                <PlusMinus />
              </summary>
              <dl className="pt-0.5 pb-5 space-y-3 text-sm">
                {BEHAVIOUR.map((b) => (
                  <div key={b.title} className="grid sm:grid-cols-[10rem_minmax(0,1fr)] gap-x-4">
                    <dt className="font-medium text-ink">{b.title}</dt>
                    <dd className="text-muted">{b.text}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </div>

          <div className="xl:sticky xl:top-8 min-w-0">
            {userUuid && <ChatbotInterface userUuid={userUuid} />}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Reading the address needs a Suspense boundary for the production build */
export default function ChatbotPage() {
  return <Suspense><BotAndNumber /></Suspense>
}
