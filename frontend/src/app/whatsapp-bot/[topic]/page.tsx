import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import Bubble from '@/components/Bubble'
import CTABand from '@/components/CTABand'
import Faq from '@/components/Faq'
import JsonLd from '@/components/JsonLd'
import PublicPage, { PageIntro } from '@/components/PublicPage'
import { ExamplePanel } from '@/components/Slip'
import { pageMeta, SITE_URL } from '@/lib/seo'
import { TOPICS } from '@/lib/topics'

type Props = { params: Promise<{ topic: string }> }

export const dynamicParams = false
export const generateStaticParams = () => TOPICS.map((t) => ({ topic: t.slug }))

const find = async ({ params }: Props) => {
  const { topic } = await params
  return TOPICS.find((t) => t.slug === topic) || notFound()
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const t = await find(props)
  return pageMeta(`/whatsapp-bot/${t.slug}`, t.metaTitle, t.description)
}

const HEADING = 'display text-[1.75rem] md:text-[2rem] leading-[1.15]'

export default async function TopicPage(props: Props) {
  const t = await find(props)
  return (
    <PublicPage>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Karoobaat', item: SITE_URL },
            { '@type': 'ListItem', position: 2, name: t.label, item: `${SITE_URL}/whatsapp-bot/${t.slug}` },
          ],
        }}
      />
      <PageIntro title={t.title}>{t.intro}</PageIntro>

      <section className="page section-y grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-10 items-center">
        <div>
          <h2 className="display-section">{t.chatTitle}</h2>
          <p className="mt-5 text-[17px] leading-7 text-muted max-w-[520px] text-pretty">{t.chatText}</p>
          <p className="mt-6"><Link href="/features" className="link">See everything it does</Link></p>
        </div>
        <ExamplePanel>
          <div className="space-y-2.5">
            {t.chat.map((m) => (
              <Bubble key={m.text} from={m.from}>{m.urdu ? <span lang="ur" dir="rtl" className="block leading-7">{m.text}</span> : m.text}</Bubble>
            ))}
          </div>
        </ExamplePanel>
      </section>

      <section className="bg-canvas border-y border-line">
        <div className="page section-y">
          <h2 className="display-section">{t.stepsTitle}</h2>
          <ol className="mt-8 lg:mt-10 grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-8">
            {t.steps.map((s) => (
              <li key={s.title} className="border-t border-line-strong pt-4">
                <h3 className="text-lg font-semibold text-ink">{s.title}</h3>
                <p className="mt-1.5 text-muted max-w-[480px] text-pretty">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="page section-y grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-14">
        <section>
          <h2 className={HEADING}>Questions</h2>
          <div className="mt-6"><Faq items={t.faq} /></div>
          <p className="mt-5 text-muted">What it costs is on the <Link href="/pricing" className="link">pricing page</Link>.</p>
        </section>
        <nav aria-labelledby="more-title">
          <h2 id="more-title" className={HEADING}>Also useful</h2>
          <ul className="mt-6 border-y border-line divide-y divide-line">
            {TOPICS.filter((o) => o !== t).map((o) => (
              <li key={o.slug} className="py-3.5">
                <Link href={`/whatsapp-bot/${o.slug}`} className="link font-medium">{o.title}</Link>
                <p className="mt-1 text-[15px] text-muted text-pretty">{o.intro}</p>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <CTABand />
    </PublicPage>
  )
}
