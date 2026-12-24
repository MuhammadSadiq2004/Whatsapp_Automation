'use client'

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from './Icons';
import { Logo } from './Logo';
import { ThemeToggle } from './ui/theme';
import { ButtonLink, cn } from './ui';
import { getStoredUser } from '@/lib/auth';

const NAV = [
  { label: 'Features', href: '/features' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Help', href: '/help' },
  { label: 'About', href: '/about' },
];

const Header = () => {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => setSignedIn(!!getStoredUser()), []);
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="deep sticky top-0 z-50 border-b border-line">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-surface focus:shadow-pop">
        Skip to content
      </a>
      <nav className="page h-16 md:h-[72px] flex items-center gap-6 lg:gap-12" aria-label="Site">
        <Link href="/" className="flex items-center h-11 rounded-lg"><Logo large /></Link>

        <ul className="hidden lg:flex items-center gap-8">
          {NAV.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={pathname === link.href ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center h-[72px] -outline-offset-2 text-[15px] font-medium border-y-2 border-t-transparent transition-colors',
                  pathname === link.href ? 'text-ink border-b-brand' : 'text-muted border-b-transparent hover:text-ink hover:border-b-line-strong'
                )}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <div className="hidden md:flex items-center gap-2">
            {signedIn ? (
              <ButtonLink href="/dashboard" variant="primary" size="lg" className="font-semibold">Open dashboard</ButtonLink>
            ) : (
              <>
                <ButtonLink href="/login" variant="ghost" size="lg" className="!px-4 hidden lg:inline-flex">Log in</ButtonLink>
                <ButtonLink href="/signup" variant="primary" size="lg" className="font-semibold">Create an account</ButtonLink>
              </>
            )}
          </div>
          <button
            ref={menuButton}
            className="lg:hidden tap-icon w-11 h-11 -mr-2 flex items-center justify-center rounded-lg text-ink hover:bg-subtle"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="site-menu"
          >
            {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </nav>

      {open && (
        <div id="site-menu" className="lg:hidden absolute inset-x-0 top-full border-y border-line bg-canvas px-5 pt-2 pb-5 shadow-pop max-h-[calc(100dvh-4rem)] md:px-8 md:max-h-[calc(100dvh-72px)] overflow-y-auto">
          <ul>
            {NAV.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={pathname === link.href ? 'page' : undefined}
                  className={cn('flex items-center h-12 text-base font-medium', pathname === link.href ? 'text-brand-ink' : 'text-ink')}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="grid gap-2 pt-2">
            {signedIn ? (
              <ButtonLink href="/dashboard" variant="primary" size="lg">Open dashboard</ButtonLink>
            ) : (
              <>
                <ButtonLink href="/signup" variant="primary" size="lg">Create an account</ButtonLink>
                <ButtonLink href="/login" size="lg">Log in</ButtonLink>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
