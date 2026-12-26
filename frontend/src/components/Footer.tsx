import Link from 'next/link';
import { INSTAGRAM, YOUTUBE } from '@/lib/contact';
import { APP_NAME, Logo } from './Logo';

// Only link to pages that exist.
const LINKS = [
  { label: 'Features', href: '/features' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Setup guide', href: '/help' },
  { label: 'Contact', href: '/help#contact' },
  { label: 'About', href: '/about' },
  { label: 'Privacy', href: '/privacy' },
  { label: 'Log in', href: '/login' },
];

const LINK = 'inline-flex items-center min-h-11 sm:min-h-9 text-[15px] text-muted hover:text-ink transition-colors';

const Footer = () => (
  <footer className="deep border-t border-line">
    <div className="page pt-10 pb-24 lg:pb-10">{/* Room for the support chat button on small screens */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <Link href="/" className="flex items-center h-11 w-fit rounded-lg"><Logo /></Link>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 sm:flex sm:flex-wrap gap-x-7">
            {LINKS.map((l) => (
              <li key={l.label}><Link href={l.href} className={LINK}>{l.label}</Link></li>
            ))}
            <li><a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" className={LINK}>Instagram</a></li>
            <li><a href={YOUTUBE} target="_blank" rel="noopener noreferrer" className={LINK}>YouTube</a></li>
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
