'use client'

import { useEffect } from 'react'
import { Button, ButtonLink } from './ui'

/** Shown in place of a page that crashed. */
export default function PageError({ error, retry, home }: { error: Error; retry: () => void; home: { href: string; label: string } }) {
  useEffect(() => { console.error(error) }, [error])
  // A tab left open from before an update asks for files that are gone; only a reload brings the new ones
  const outdated = error.name === 'ChunkLoadError' || /loading chunk|dynamically imported module/i.test(error.message)
  return (
    <div role="alert" className="max-w-md mx-auto py-16 px-5">
      <h1 className="display text-[1.75rem] leading-tight">{outdated ? 'This page needs a reload' : 'This page stopped working'}</h1>
      <p className="mt-3 text-muted">
        {outdated
          ? 'We couldn’t load a part of it. Karoobaat was probably updated while this tab was open, or your internet dropped for a moment.'
          : 'Something broke on our side. You didn’t do anything wrong, and what you already saved is safe.'}
      </p>
      <p className="mt-2 text-ink">
        {outdated ? 'Reload to get the new version.' : 'Try again. If it keeps happening, contact us and tell us what you were doing.'}
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button variant="primary" onClick={outdated ? () => window.location.reload() : retry}>{outdated ? 'Reload' : 'Try again'}</Button>
        <ButtonLink href={home.href}>{home.label}</ButtonLink>
        {!outdated && <ButtonLink href="/help#contact" variant="ghost">Contact us</ButtonLink>}
      </div>
    </div>
  )
}
