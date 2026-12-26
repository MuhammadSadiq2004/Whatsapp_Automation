import type { Metadata } from 'next'
import PublicPage, { PageIntro } from '@/components/PublicPage'
import { ButtonLink } from '@/components/ui'

export const metadata: Metadata = { title: 'Page not found' }

export default function NotFound() {
  return (
    <PublicPage>
      <PageIntro title="We can’t find this page">The address may have a typing mistake, or the page was moved or removed.</PageIntro>
      <div className="page py-12 flex flex-wrap gap-3">
        <ButtonLink href="/" variant="primary" size="lg">Go to the home page</ButtonLink>
        <ButtonLink href="/dashboard" size="lg">Open your dashboard</ButtonLink>
        <ButtonLink href="/help" size="lg">Get help</ButtonLink>
      </div>
    </PublicPage>
  )
}
