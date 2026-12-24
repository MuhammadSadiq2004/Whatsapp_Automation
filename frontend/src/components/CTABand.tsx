import type { ReactNode } from 'react';
import { ButtonLink } from './ui';

/** Last section of a public page: one next step, with room for something useful beside it. */
const CTABand = ({
  title = 'Try it before your customers do',
  text = 'Create an account, add a few products and write to the test chat. You don’t need to connect a number first.',
  children,
}: { title?: string; text?: string; children?: ReactNode }) => (
  <section className="deep">
    <div className={`max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-24 ${children ? 'grid lg:grid-cols-2 gap-12 lg:gap-16' : ''}`}>
      <div>
        <h2 className="display-xl text-4xl md:text-[3.25rem]">{title}</h2>
        <p className="text-lg text-muted mt-5 max-w-md text-pretty">{text}</p>
        <ButtonLink href="/signup" variant="primary" size="lg" className="mt-7 w-full sm:w-auto">Create an account</ButtonLink>
      </div>
      {children}
    </div>
  </section>
);

export default CTABand;
