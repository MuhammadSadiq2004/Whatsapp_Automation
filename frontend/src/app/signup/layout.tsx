import type { ReactNode } from 'react'
import { pageMeta } from '@/lib/seo'

export const metadata = pageMeta('/signup', 'Create an account', 'Create a Karoobaat account and try the WhatsApp bot free with your own products. You don’t need a card.')

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
