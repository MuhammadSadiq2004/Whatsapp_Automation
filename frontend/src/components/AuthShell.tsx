import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from './Logo'
import OrderSlip from './OrderSlip'
import Slip, { SlipHead } from './Slip'
import { ThemeToggle } from './ui/theme'

/** The form, with a look at what lands on the counter beside it on large screens. */
export default function AuthShell({ title, subtitle, children, footer }: {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="flex flex-col">
        <header className="deep lg:hidden flex items-center justify-between px-4 sm:px-6 h-16">
          <Link href="/" className="rounded-lg"><Logo /></Link>
          <ThemeToggle />
        </header>
        <main className="flex-1 px-4 sm:px-6 pt-10 lg:pt-20 pb-16">
          <div className="w-full max-w-md mx-auto">
            <h1 className="display text-4xl">{title}</h1>
            {subtitle && <p className="text-muted mt-3">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <p className="mt-8 pt-6 border-t border-line text-sm text-muted">{footer}</p>}
          </div>
        </main>
      </div>
      <aside className="deep hidden lg:block overflow-hidden" aria-label="About Karoobaat">
        <div className="sticky top-0 h-dvh flex flex-col px-12 xl:px-16 py-5">
          <div className="flex items-center justify-between">
            <Link href="/" className="rounded-lg"><Logo /></Link>
            <ThemeToggle />
          </div>
          <div className="flex-1 flex flex-col justify-center gap-10 min-h-0">
            <p className="display-xl text-5xl">The bot takes the order. You get the slip.</p>
            <div className="relative h-80 w-full max-w-sm" aria-hidden="true">
              <div className="absolute top-40 left-12 right-0 rotate-3">
                <Slip paper="pink">
                  <SlipHead title="Payment / refund" stamp="Needs you" />
                  <p className="mt-3 text-[15px]">Charged twice and wants a refund. The bot is paused in this chat.</p>
                </Slip>
              </div>
              <div className="absolute top-0 left-0 right-10 -rotate-3"><div className="slip-print"><OrderSlip /></div></div>
            </div>
          </div>
          <p className="text-sm text-muted">Examples, not real customers.</p>
        </div>
      </aside>
    </div>
  )
}

/** After a failed submit, put the cursor in the first field that needs fixing. */
export const focusFirst = (ids: string[]) => document.getElementById(ids[0])?.focus()
