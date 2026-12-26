import type { ReactNode } from 'react'
import { NOT_IN_SEARCH } from '@/lib/seo'

export const metadata = { title: 'Choose a new password', robots: NOT_IN_SEARCH }

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
