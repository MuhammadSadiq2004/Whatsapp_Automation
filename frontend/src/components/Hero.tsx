import { ButtonLink } from './ui';
import OrderSlip from './OrderSlip';
import Phone from './Phone';
import WhatsAppChat from './WhatsAppChat';
import { trial } from '@/lib/plans.json';

const Hero = () => (
  <section className="deep overflow-clip">
    <div className="page pt-12 pb-16 md:pt-14 md:pb-20 lg:py-12 grid grid-cols-1 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] items-center gap-x-12 xl:gap-x-16 gap-y-12">
      <div>
        {/* Three lines on phones and beside the chat, two on tablets, so "Turn" never stands alone */}
        <h1 className="display-xl">
          <span className="block sm:inline lg:block">Turn WhatsApp </span>
          <span className="block sm:inline lg:block">chats into </span>
          <span className="block sm:inline lg:block">orders</span>
        </h1>
        <p className="mt-5 lg:mt-6 text-[17px] lg:text-lg leading-7 text-muted max-w-[480px] text-pretty">
          A WhatsApp bot for shops in Pakistan. It answers product questions, takes the order, and calls you in when a customer needs a person.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 mt-7 lg:mt-8">
          <ButtonLink href="/signup" variant="primary" size="xl">Create an account</ButtonLink>
          <ButtonLink href="#how-it-works" size="xl" className="!font-medium !bg-transparent hover:!bg-subtle !border-line-strong">See how it works</ButtonLink>
        </div>
        <p className="mt-4 text-sm text-muted">Free for {trial.days} days or {trial.messages} messages. You don’t need a card.</p>
      </div>

      <figure className="w-full max-w-[308px] ml-auto sm:mx-auto lg:mr-6 xl:mr-14 sm:max-w-[324px] pb-11 sm:pb-8">
        <Phone
          front={
            // Floats over the empty end of the chat, so it never covers a message
            <div className="phone-slip absolute -bottom-10 left-0 w-[256px] sm:-bottom-6 sm:-left-28 lg:-left-16 xl:-left-36">
              <div className="slip-print [animation-delay:3.1s]"><OrderSlip compact /></div>
            </div>
          }
        >
          <WhatsAppChat />
        </Phone>
        <figcaption className="sr-only">
          Example: a customer orders in the chat, and the order lands on your Orders page.
        </figcaption>
      </figure>
    </div>
  </section>
);

export default Hero;
