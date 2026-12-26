import type { ReactNode } from 'react'
import { pageMeta } from '@/lib/seo'

export const metadata = pageMeta('/login', 'Log in', 'Log in to Karoobaat to see your WhatsApp orders, chats and products.')

export default function Layout({ children }: { children: ReactNode }) {
  return children
}
