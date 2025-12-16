'use client';

import Link from 'next/link';
import { Check, Shield, Sparkles } from './Icons';

type SidebarVariant = 'light' | 'dark';

interface PricingAboutSidebarProps {
  variant?: SidebarVariant;
}

const planFeatures = [
  'Up to 10k messages/month',
  'Unlimited campaigns',
  'Priority support',
];

const aboutPoints = [
  'Privacy-first, GDPR-friendly by default',
  '99.9% uptime across all regions',
  'Human support with WhatsApp expertise',
];

const statBlocks = [
  { label: 'Countries', value: '50+' },
  { label: 'Teams served', value: '10K+' },
  { label: 'Avg. CSAT', value: '4.9/5' },
];

export default function PricingAboutSidebar({ variant = 'light' }: PricingAboutSidebarProps) {
  const isDark = variant === 'dark';
  const panel = isDark
    ? 'bg-gray-800 border border-gray-700 text-white'
    : 'bg-white border border-gray-200 shadow-sm text-gray-900';
  const subtle = isDark ? 'text-gray-300' : 'text-gray-600';
  const pill = isDark ? 'bg-gray-700 text-white/80' : 'bg-gray-100 text-gray-700';
  const button =
    'inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-colors';
  const buttonPrimary = isDark
    ? `${button} bg-whatsapp-teal text-white hover:bg-whatsapp-light-green`
    : `${button} bg-gradient-to-r from-whatsapp-teal to-whatsapp-light-green text-white shadow-sm hover:shadow`;
  const buttonGhost = isDark
    ? `${button} bg-gray-700 text-white hover:bg-gray-600`
    : `${button} bg-gray-50 text-gray-800 hover:bg-gray-100`;

  return (
    <aside className="space-y-4 lg:space-y-6">
      {/* Pricing highlight */}
      <div className={`rounded-2xl p-6 ${panel}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className={`text-xs uppercase tracking-wide ${subtle}`}>Pricing</p>
            <h3 className="text-xl font-semibold">Professional</h3>
            <p className={`text-sm mt-1 ${subtle}`}>Best for growing teams</p>
          </div>
          <div className={`${pill} px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1`}>
            <Sparkles className="w-4 h-4" />
            14-day trial
          </div>
        </div>

        <div className="mt-4 flex items-baseline gap-2">
          <span className="text-3xl font-bold">$79</span>
          <span className={subtle}>/month</span>
        </div>

        <ul className="mt-4 space-y-2">
          {planFeatures.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-sm">
              <Check className="w-4 h-4 text-whatsapp-light-green mt-0.5" />
              <span className={subtle}>{feature}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 space-y-3">
          <Link href="/pricing" className={buttonPrimary}>
            View pricing
          </Link>
          <Link href="/signup" className={buttonGhost}>
            Start free trial
          </Link>
        </div>
      </div>

      {/* About snippet */}
      <div className={`rounded-2xl p-6 ${panel}`}>
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-whatsapp-teal/10 text-whatsapp-teal">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <p className={`text-xs uppercase tracking-wide ${subtle}`}>About</p>
            <h3 className="text-lg font-semibold">Built for reliability</h3>
            <p className={`text-sm mt-1 ${subtle}`}>
              Enterprise-grade WhatsApp automation with compliance, observability, and human support.
            </p>
          </div>
        </div>

        <ul className="mt-4 space-y-2">
          {aboutPoints.map((point) => (
            <li key={point} className={`text-sm ${subtle}`}>
              • {point}
            </li>
          ))}
        </ul>

        <div className="mt-4 grid grid-cols-3 gap-3">
          {statBlocks.map((stat) => (
            <div key={stat.label} className={`rounded-lg p-3 ${isDark ? 'bg-gray-700' : 'bg-gray-50'}`}>
              <p className="text-lg font-semibold">{stat.value}</p>
              <p className={`text-xs ${subtle}`}>{stat.label}</p>
            </div>
          ))}
        </div>

        <Link
          href="/about"
          className={`${buttonGhost} mt-4`}
        >
          Learn more
        </Link>
      </div>
    </aside>
  );
}
