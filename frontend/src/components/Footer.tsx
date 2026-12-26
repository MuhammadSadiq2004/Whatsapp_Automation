import Link from 'next/link';
import { SOCIALS } from '@/lib/contact';
import { APP_NAME, Logo } from './Logo';
import SocialIcon from './SocialIcon';
import { TOPICS } from '@/lib/topics';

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
          </ul>
        </nav>
      </div>
      <section aria-labelledby="footer-topics" className="mt-6 pt-5 border-t border-line flex flex-wrap items-center gap-x-7 gap-y-1">
        <h2 id="footer-topics" className="w-full sm:w-auto text-[15px] font-semibold text-ink">WhatsApp bot for</h2>
        <ul className="flex flex-wrap gap-x-7">
          {TOPICS.map((t) => <li key={t.slug}><Link href={`/whatsapp-bot/${t.slug}`} className={LINK}>{t.label}</Link></li>)}
        </ul>
      </section>
      <section aria-labelledby="footer-social" className="mt-6 pt-5 border-t border-line flex flex-wrap items-center gap-x-7 gap-y-1">
        <h2 id="footer-social" className="w-full sm:w-auto text-[15px] font-semibold text-ink">Follow us</h2>
        <ul className="flex flex-wrap gap-x-7">
          {SOCIALS.map((s) => (
            <li key={s.name}>
              <a href={s.href} target="_blank" rel="noopener noreferrer" className={`${LINK} gap-2.5`}>
                <SocialIcon name={s.name} className="size-5" />{s.name}
              </a>
            </li>
          ))}
        </ul>
      </section>
      <p className="mt-5 text-[13px] text-muted">
        © {new Date().getFullYear()} {APP_NAME}. Not affiliated with WhatsApp or Meta. WhatsApp™ is a trademark of its respective owner.
      </p>
    </div>
  </footer>
);

export default Footer;
