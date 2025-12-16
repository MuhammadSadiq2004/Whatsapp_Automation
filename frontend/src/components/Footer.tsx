'use client'

import React from 'react';
import Link from 'next/link';

const Footer = () => {
  const footerLinks = {
    Product: [
      { label: 'Features', href: '/features', isRouter: true },
      { label: 'Pricing', href: '/pricing', isRouter: true },
      { label: 'API', href: '#api', isRouter: false },
      { label: 'Integrations', href: '#integrations', isRouter: false },
    ],
    Resources: [
      { label: 'Documentation', href: '#docs', isRouter: false },
      { label: 'Tutorials', href: '#tutorials', isRouter: false },
      { label: 'Blog', href: '#blog', isRouter: false },
      { label: 'Community', href: '#community', isRouter: false },
    ],
    Company: [
      { label: 'About', href: '/about', isRouter: true },
      { label: 'Careers', href: '#careers', isRouter: false },
      { label: 'Contact', href: '#contact', isRouter: false },
      { label: 'Partners', href: '#partners', isRouter: false },
    ],
    Legal: [
      { label: 'Privacy Policy', href: '#privacy', isRouter: false },
      { label: 'Terms of Service', href: '#terms', isRouter: false },
      { label: 'Cookie Policy', href: '#cookies', isRouter: false },
      { label: 'GDPR', href: '#gdpr', isRouter: false },
    ],
  };

  const socialLinks = [
    {
      name: 'Twitter',
      icon: (
        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M23 3a10.9 10.9 0 01-3.14 1.53 4.48 4.48 0 00-7.86 3v1A10.66 10.66 0 013 4s-4 9 5 13a11.64 11.64 0 01-7 2c9 5 20 0 20-11.5a4.5 4.5 0 00-.08-.83A7.72 7.72 0 0023 3z" />
        </svg>
      ),
      href: '#twitter',
    },
    {
      name: 'LinkedIn',
      icon: (
        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2z" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      ),
      href: '#linkedin',
    },
    {
      name: 'GitHub',
      icon: (
        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 00-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0020 4.77 5.07 5.07 0 0019.91 1S18.73.65 16 2.48a13.38 13.38 0 00-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 005 4.77a5.44 5.44 0 00-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 009 18.13V22" />
        </svg>
      ),
      href: '#github',
    },
  ];

  return (
    <footer className="bg-whatsapp-deep-teal dark:bg-gray-950 text-white pt-10 sm:pt-12 md:pt-16 pb-6 sm:pb-8">
      <div className="container mx-auto px-3 xs:px-4 sm:px-6">
        {/* Main Footer Content */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6 sm:gap-8 mb-8 sm:mb-12">
          {/* Logo & Description */}
          <div className="col-span-2 md:col-span-4 lg:col-span-1 mb-4 lg:mb-0">
            <Link href="/" className="flex items-center gap-2 mb-3 sm:mb-4">
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-whatsapp-light-green rounded-lg sm:rounded-xl flex items-center justify-center flex-shrink-0">
                <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
              </div>
              <span className="text-base sm:text-lg md:text-xl font-bold">WhatsApp Auto</span>
            </Link>
            <p className="text-whatsapp-pale-bubble text-xs sm:text-sm mb-3 sm:mb-4">
              Automate WhatsApp communications at scale with privacy and reliability.
            </p>
            {/* Social Links */}
            <div className="flex gap-2 sm:gap-3">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-whatsapp-teal hover:bg-whatsapp-light-green transition-colors duration-200 flex items-center justify-center focus-ring touch-target"
                  aria-label={social.name}
                >
                  {social.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Footer Links */}
          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h3 className="font-bold text-sm sm:text-base md:text-lg mb-2 sm:mb-3 md:mb-4">{category}</h3>
              <ul className="space-y-1.5 sm:space-y-2">
                {links.map((link) => (
                  <li key={link.label}>
                    {link.isRouter ? (
                      <Link
                        href={link.href}
                        className="text-whatsapp-pale-bubble hover:text-whatsapp-light-green transition-colors duration-200 text-xs sm:text-sm focus-ring rounded px-1"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        className="text-whatsapp-pale-bubble hover:text-whatsapp-light-green transition-colors duration-200 text-xs sm:text-sm focus-ring rounded px-1"
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Divider */}
        <div className="border-t border-whatsapp-teal/30 pt-4 sm:pt-6 md:pt-8">
          {/* Bottom Bar */}
          <div className="flex flex-col md:flex-row justify-between items-center gap-3 sm:gap-4">
            <p className="text-whatsapp-pale-bubble text-[10px] xs:text-xs text-center md:text-left">
              © {new Date().getFullYear()} WhatsApp Automation Platform. All rights reserved.
            </p>
            <p className="text-whatsapp-pale-bubble text-[10px] xs:text-xs text-center md:text-right max-w-md">
              Not affiliated with WhatsApp or Meta. WhatsApp™ is a trademark of its respective owner.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
