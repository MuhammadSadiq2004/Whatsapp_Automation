import Link from 'next/link';
import { APP_NAME, Logo } from './Logo';

// Only link to pages that exist.
const LINKS = [
  { label: 'Features', href: '/features' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Setup guide', href: '/help' },
  { label: 'Contact', href: '/help#contact' },
  { label: 'About', href: '/about' },
  { label: 'Log in', href: '/login' },
];

const Footer = () => (
  <footer className="deep border-t border-line">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <Link href="/" className="w-fit rounded-lg"><Logo /></Link>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 sm:flex sm:flex-wrap gap-x-6">
            {LINKS.map((l) => (
              <li key={l.label}><Link href={l.href} className="inline-flex items-center min-h-[36px] text-sm text-muted hover:text-ink">{l.label}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="mt-6 text-[13px] text-muted">
        © {new Date().getFullYear()} {APP_NAME}. Not affiliated with WhatsApp or Meta. WhatsApp™ is a trademark of its respective owner.
      </p>
    </div>
  </footer>
);

export default Footer;
