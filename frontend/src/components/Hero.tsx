import { ButtonLink } from './ui';
import OrderSlip from './OrderSlip';
import WhatsAppChat from './WhatsAppChat';

/** On large screens the order slip hangs over the bottom edge, so the next section leaves room for it. */
const Hero = () => (
  <section className="deep relative z-10 overflow-x-clip">
    <div className="page pt-10 sm:pt-12 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.88fr)] gap-x-12 xl:gap-x-16 gap-y-12">
      <div className="hero-copy lg:pb-16">
        <h1 className="display-xl display-hero">Turn WhatsApp chats into orders</h1>
        <p className="mt-6 lg:mt-8 text-lg sm:text-xl text-muted max-w-lg text-pretty">
          A bot that answers product questions, takes the order, and calls you in when a customer needs a person.
        </p>
        <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-4 mt-8">
          <ButtonLink href="/signup" variant="primary" size="xl">Create an account</ButtonLink>
          <ButtonLink href="#how-it-works" size="xl" className="!bg-transparent hover:!bg-subtle !border-control">See how it works</ButtonLink>
        </div>
      </div>

      <figure className="relative w-full max-w-[560px] mx-auto pb-12 lg:pb-0 lg:-mb-16">
        <WhatsAppChat />
        {/* Lies over the empty end of the chat, so it never covers a message */}
        <div className="relative -mt-28 -ml-2 w-[92%] sm:w-[400px] lg:absolute lg:mt-0 lg:ml-0 lg:-left-8 xl:-left-14 lg:top-[calc(100%-7rem)] -rotate-3">
          <div className="slip-print"><OrderSlip /></div>
        </div>
        <figcaption className="sr-only">
          Example: a customer orders in the chat, and the order lands on your Orders page.
        </figcaption>
      </figure>
    </div>
  </section>
);

export default Hero;
