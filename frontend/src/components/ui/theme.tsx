'use client'

import { useCallback, useEffect, useState } from 'react'
import { Monitor, Moon, Sun } from '../Icons'
import { cn } from './index'

export type ThemeChoice = 'light' | 'dark' | 'system'

const apply = (choice: ThemeChoice) => {
  const dark = choice === 'dark' || (choice === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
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

  const set = useCallback((next: ThemeChoice) => {
    localStorage.setItem('theme', next)
    setChoice(next)
    apply(next)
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
    <div role="group" aria-label="Theme" className={cn('grid grid-cols-3 gap-1 rounded-lg bg-subtle p-1 ring-1 ring-inset ring-line', className)}>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={choice === value}
          onClick={() => set(value)}
          className={cn(
            'tap flex items-center justify-center gap-1.5 h-7 rounded-md text-xs font-medium transition-colors',
            choice === value ? 'bg-surface text-ink shadow-sm ring-1 ring-line' : 'text-muted hover:text-ink'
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
  const flip = () => set(document.documentElement.classList.contains('dark') ? 'light' : 'dark')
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
