import Link from 'next/link';
import { MessageCircle } from './Icons';

// Only link to pages that exist.
const LINKS: Record<string, { label: string; href: string }[]> = {
  Product: [{ label: 'Features', href: '/features' }, { label: 'Pricing', href: '/pricing' }],
  Help: [{ label: 'Setup guide', href: '/help' }, { label: 'Contact', href: '/help#contact' }],
  Company: [{ label: 'About', href: '/about' }],
  Account: [{ label: 'Log in', href: '/login' }, { label: 'Sign up', href: '/signup' }],
};

const Footer = () => (
  <footer className="bg-surface border-t border-line">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
      <div className="grid grid-cols-2 md:grid-cols-6 gap-8">
        <div className="col-span-2">
          <Link href="/" className="inline-flex items-center gap-2.5 font-semibold text-ink">
            <span className="w-8 h-8 rounded-lg bg-brand text-white flex items-center justify-center"><MessageCircle className="w-[18px] h-[18px]" /></span>
            WhatsApp Auto
          </Link>
          <p className="text-sm text-muted mt-3 max-w-xs">Answers, orders, complaints and campaigns for your shop&apos;s WhatsApp.</p>
        </div>
        {Object.entries(LINKS).map(([group, links]) => (
          <div key={group}>
            <h3 className="text-sm font-semibold text-ink">{group}</h3>
            <ul className="mt-3 space-y-2">
              {links.map((l) => (
                <li key={l.label}><Link href={l.href} className="text-sm text-muted hover:text-ink">{l.label}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-10 pt-6 border-t border-line flex flex-col md:flex-row justify-between gap-2 text-xs text-muted">
        <p>© {new Date().getFullYear()} WhatsApp Auto</p>
        <p>Not affiliated with WhatsApp or Meta. WhatsApp™ is a trademark of its respective owner.</p>
      </div>
    </div>
  </footer>
);

export default Footer;
