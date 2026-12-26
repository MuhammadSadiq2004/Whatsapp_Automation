import DashboardLayout from '../../components/dashboard/DashboardLayout'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { NOT_IN_SEARCH } from '@/lib/seo'

export const metadata: Metadata = { title: { absolute: 'Karoobaat' }, robots: NOT_IN_SEARCH }

interface LayoutProps {
  children: ReactNode
}

export default function Layout({ children }: LayoutProps) {
  return <DashboardLayout>{children}</DashboardLayout>
}

