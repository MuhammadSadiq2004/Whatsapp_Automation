import { ButtonLink } from './ui';
import OrderSlip from './OrderSlip';
import WhatsAppChat from './WhatsAppChat';

/** The chat hangs over the bottom edge on large screens, so the next section leaves room for it. */
const Hero = () => (
  <section className="deep relative z-10 overflow-x-clip">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 lg:pt-16">
      <h1 className="display-xl text-[2.35rem] sm:text-[4.25rem] lg:text-[5.9rem]">
        Turn WhatsApp chats into orders
      </h1>

      <div className="mt-7 lg:mt-10 grid lg:grid-cols-[minmax(0,1fr)_430px] gap-x-12 gap-y-10">
        <div>
          <p className="text-lg sm:text-xl text-muted max-w-md text-pretty">
            A bot that answers product questions, takes the order, and calls you in when a customer needs a person.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 mt-7">
            <ButtonLink href="/signup" variant="primary" size="lg">Create an account</ButtonLink>
            <ButtonLink href="#how-it-works" variant="ghost" size="lg" className="!text-ink underline decoration-line-strong underline-offset-4">See how it works</ButtonLink>
          </div>
        </div>

        <figure className="relative w-full max-w-[430px] mx-auto pb-12 lg:pb-0 lg:-mb-24">
          <WhatsAppChat />
          <div className="relative -mt-5 -ml-1 w-[94%] sm:w-[340px] lg:absolute lg:mt-0 lg:ml-0 lg:-left-[322px] lg:bottom-16 -rotate-3">
            <div className="slip-print"><OrderSlip /></div>
          </div>
          <figcaption className="sr-only">
            Example: a customer orders in the chat, and the order lands on your Orders page.
          </figcaption>
        </figure>
      </div>
    </div>
  </section>
);

export default Hero;
