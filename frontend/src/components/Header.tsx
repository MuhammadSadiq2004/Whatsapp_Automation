'use client'

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, MessageCircle, X } from './Icons';
import { ThemeToggle } from './ui/theme';
import { ButtonLink, cn } from './ui';
import { getStoredUser } from '@/lib/auth';

const NAV = [
  { label: 'Home', href: '/' },
  { label: 'Features', href: '/features' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'About', href: '/about' },
  { label: 'Help', href: '/help' },
];

const Header = () => {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    setSignedIn(!!getStoredUser());
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header
      className={cn(
        'fixed top-0 left-0 right-0 w-full z-50 transition-colors duration-200',
        scrolled || open ? 'bg-surface/85 backdrop-blur-md border-b border-line' : 'bg-transparent border-b border-transparent'
      )}
    >
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4" aria-label="Site">
        <Link href="/" className="flex items-center gap-2.5 font-semibold text-ink">
          <span className="w-8 h-8 rounded-lg bg-brand text-white flex items-center justify-center">
            <MessageCircle className="w-[18px] h-[18px]" />
          </span>
          WhatsApp Auto
        </Link>

        <ul className="hidden md:flex items-center gap-1">
          {NAV.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={pathname === link.href ? 'page' : undefined}
                className={cn(
                  'px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                  pathname === link.href ? 'text-ink bg-subtle' : 'text-muted hover:text-ink hover:bg-subtle'
                )}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <div className="hidden md:flex items-center gap-2">
            {signedIn ? (
              <ButtonLink href="/dashboard" variant="primary" size="sm">Open dashboard</ButtonLink>
            ) : (
              <>
                <ButtonLink href="/login" variant="ghost" size="sm">Log in</ButtonLink>
                <ButtonLink href="/signup" variant="primary" size="sm">Create account</ButtonLink>
              </>
            )}
          </div>
          <button
            className="md:hidden tap-icon w-9 h-9 flex items-center justify-center rounded-lg text-muted hover:bg-subtle"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </nav>

      {open && (
        <div className="md:hidden border-t border-line bg-surface px-4 py-3 space-y-1 animate-in">
          {NAV.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn('tap flex items-center px-3 py-2.5 rounded-lg text-sm font-medium', pathname === link.href ? 'bg-subtle text-ink' : 'text-muted')}
            >
              {link.label}
            </Link>
          ))}
          <div className="grid grid-cols-2 gap-2 pt-2">
            {signedIn ? (
              <ButtonLink href="/dashboard" variant="primary" className="col-span-2">Open dashboard</ButtonLink>
            ) : (
              <>
                <ButtonLink href="/login">Log in</ButtonLink>
                <ButtonLink href="/signup" variant="primary">Create account</ButtonLink>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
