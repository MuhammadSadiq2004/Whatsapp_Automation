'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { Check, MessageCircle } from './Icons'
import { ThemeToggle } from './ui/theme'

const POINTS = [
  'Answers customers on WhatsApp day and night',
  'Takes orders with the prices you set',
  'Hands complaints and tricky chats to you',
  'Sends campaigns only to people who opted in',
]

/** Split screen for the login and sign-up pages: brand panel left, form right. */
export default function AuthShell({ title, subtitle, children, footer }: {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="min-h-dvh grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] bg-canvas">
      <aside className="hidden lg:flex flex-col justify-between p-10 xl:p-14 bg-brand text-white relative overflow-hidden">
        <div aria-hidden className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-white/10" />
        <div aria-hidden className="absolute -left-16 bottom-10 w-64 h-64 rounded-full bg-black/10" />
        <Link href="/" className="relative flex items-center gap-2.5 font-semibold text-lg">
          <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center"><MessageCircle className="w-5 h-5" /></span>
          WhatsApp Auto
        </Link>

        <div className="relative max-w-md">
          <p className="text-3xl xl:text-4xl font-semibold tracking-tight leading-tight">Your shop&apos;s WhatsApp, handled.</p>
          <ul className="mt-8 space-y-3.5">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-3 text-white/90">
                <span className="mt-0.5 w-5 h-5 rounded-full bg-white/20 flex items-center justify-center shrink-0"><Check className="w-3 h-3" /></span>
                {p}
              </li>
            ))}
          </ul>

          <figure className="mt-10 rounded-2xl bg-white/10 ring-1 ring-white/15 p-4 space-y-2 text-sm">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white text-gray-900 px-3 py-2">Do you have the Classic Tee in medium?</p>
            <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-black/20 px-3 py-2">Yes! Classic Tee, size M is Rs. 1,500 and we have 12 left. Want me to place an order?</p>
            <figcaption className="text-xs text-white/70 pt-1">The bot replies from your own products and policies.</figcaption>
          </figure>
        </div>

        <p className="relative text-xs text-white/70">Built on the official WhatsApp Business Platform.</p>
      </aside>

      <main className="flex flex-col">
        <div className="flex items-center justify-between px-5 sm:px-8 h-16">
          <Link href="/" className="lg:invisible flex items-center gap-2 font-semibold text-ink">
            <span className="w-8 h-8 rounded-lg bg-brand text-white flex items-center justify-center"><MessageCircle className="w-[18px] h-[18px]" /></span>
            WhatsApp Auto
          </Link>
          <ThemeToggle />
        </div>
        <div className="flex-1 flex items-center justify-center px-5 sm:px-8 py-8">
          <div className="w-full max-w-md animate-in">
            <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-ink">{title}</h1>
            {subtitle && <p className="text-sm text-muted mt-2">{subtitle}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 text-sm text-muted text-center">{footer}</div>}
          </div>
        </div>
      </main>
    </div>
  )
}
