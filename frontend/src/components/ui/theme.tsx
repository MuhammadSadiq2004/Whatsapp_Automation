'use client'

import { useCallback, useEffect, useState, type MouseEvent } from 'react'
import { Monitor, Moon, Sun } from '../Icons'
import { cn } from './index'

export type ThemeChoice = 'light' | 'dark' | 'system'

const isDark = (choice: ThemeChoice) =>
  choice === 'dark' || (choice === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

const apply = (choice: ThemeChoice) => {
  document.documentElement.classList.toggle('dark', isDark(choice))
}

const SPREAD_MS = 1300
const POINTS = 90
const STEPS = 14

/**
 * Outlines of a blob growing from (x, y), like ink soaking into paper. Slow waves
 * around the edge make it uneven, they drift as it grows, and they flatten out at
 * the end so the last outline covers the whole page. Every press looks different.
 */
const blobOutlines = (x: number, y: number, reach: number) => {
  const [a, b, c, d] = Array.from({ length: 4 }, () => Math.random() * Math.PI * 2)
  return Array.from({ length: STEPS + 1 }, (_, step) => {
    const t = step / STEPS
    const outline = Array.from({ length: POINTS }, (_, i) => {
      const angle = (i / POINTS) * Math.PI * 2
      const waves =
        0.17 * Math.sin(2 * angle + a + t) +
        0.12 * Math.sin(3 * angle + b - 1.4 * t) +
        0.07 * Math.sin(5 * angle + c + 2 * t) +
        0.035 * Math.sin(8 * angle + d - 2.5 * t)
      const radius = reach * t * (1 + waves * (1 - t ** 4))
      return `${(x + radius * Math.cos(angle)).toFixed(1)}px ${(y + radius * Math.sin(angle)).toFixed(1)}px`
    })
    return `polygon(${outline.join(',')})`
  })
}

/** Same, but the new theme spreads out from the button that was pressed */
const applyFrom = (button: Element, choice: ThemeChoice) => {
  const unchanged = document.documentElement.classList.contains('dark') === isDark(choice)
  if (unchanged || !document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply(choice)
    return
  }
  const box = button.getBoundingClientRect()
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  const farthestCorner = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  document
    .startViewTransition(() => apply(choice))
    .ready.then(() => {
      document.documentElement.animate(
        { clipPath: blobOutlines(x, y, farthestCorner * 1.02) },
        { duration: SPREAD_MS, easing: 'cubic-bezier(0.45, 0, 0.25, 1)', pseudoElement: '::view-transition-new(root)' }
      )
    })
    // Rejects when another switch interrupts it; the theme itself is still applied
    .catch(() => {})
}

/** The saved theme choice; "system" follows the computer's setting. */
export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>('system')

  useEffect(() => {
    const saved = (localStorage.getItem('theme') as ThemeChoice) || 'system'
    setChoice(saved)
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      if ((localStorage.getItem('theme') || 'system') === 'system') apply('system')
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  const set = useCallback((next: ThemeChoice, button: Element) => {
    localStorage.setItem('theme', next)
    setChoice(next)
    applyFrom(button, next)
  }, [])

  return { choice, set }
}

const OPTIONS: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Auto', icon: Monitor },
]

/** Three-way Light / Dark / Auto picker */
export function ThemePicker({ className }: { className?: string }) {
  const { choice, set } = useTheme()
  return (
    <div role="group" aria-label="Theme" className={cn('grid grid-cols-3 gap-1 rounded-lg bg-subtle p-0.5', className)}>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={choice === value}
          onClick={(e) => set(value, e.currentTarget)}
          className={cn(
            'tap flex items-center justify-center gap-1.5 h-7 rounded-md text-xs font-medium transition-colors',
            choice === value ? 'bg-surface text-ink ring-1 ring-inset ring-line-strong' : 'text-muted hover:text-ink'
          )}
        >
          <Icon className="w-3.5 h-3.5" /> {label}
        </button>
      ))}
    </div>
  )
}

/** One button that flips between light and dark */
export function ThemeToggle({ className }: { className?: string }) {
  const { set } = useTheme()
  const flip = (e: MouseEvent<HTMLButtonElement>) =>
    set(document.documentElement.classList.contains('dark') ? 'light' : 'dark', e.currentTarget)
  return (
    <button
      onClick={flip}
      aria-label="Switch between light and dark mode"
      title="Light / dark mode"
      className={cn('tap-icon h-9 w-9 inline-flex items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-ink transition-colors', className)}
    >
      <Sun className="w-[18px] h-[18px] hidden dark:block" />
      <Moon className="w-[18px] h-[18px] dark:hidden" />
    </button>
  )
}
