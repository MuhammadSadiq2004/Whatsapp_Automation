'use client'

import { ButtonLink } from './ui';
import WhatsAppChat from './WhatsAppChat';

const Hero = () => (
  <section className="bg-canvas overflow-x-clip">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-20 lg:pt-32 lg:pb-24 grid lg:grid-cols-[1.1fr_1fr] gap-14 lg:gap-16 items-center">
      <div className="text-center lg:text-left">
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-ink text-balance leading-[1.08]">
          Turn WhatsApp chats into <span className="text-brand-ink">orders</span>
        </h1>
        <p className="text-lg text-muted mt-5 max-w-xl mx-auto lg:mx-0 text-pretty">
          A bot that answers customers from your own products and policies, takes their orders, and calls you in when someone needs a person.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start mt-8">
          <ButtonLink href="/signup" variant="primary" size="lg">Create an account</ButtonLink>
          <ButtonLink href="#how-it-works" size="lg">See how it works</ButtonLink>
        </div>
        <p className="text-sm text-muted mt-5">Works with WhatsApp&apos;s official Cloud API.</p>
      </div>
      <WhatsAppChat />
    </div>
  </section>
);

export default Hero;
