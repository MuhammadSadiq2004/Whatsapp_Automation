import type { ReactNode } from 'react';
import { ButtonLink } from './ui';

/** Last section of a public page: one next step, with room for something useful beside it. */
const CTABand = ({
  title = 'Try it before your customers do',
  text = 'Create an account, add a few products and write to the test chat. You don’t need to connect a number first.',
  children,
}: { title?: string; text?: string; children?: ReactNode }) => (
  <section className="deep">
    <div className={`page py-16 md:py-24 lg:py-32 ${children ? 'grid lg:grid-cols-2 gap-12 lg:gap-16' : ''}`}>
      <div>
        <h2 className="display-xl text-4xl md:text-6xl max-w-4xl">{title}</h2>
        <p className="text-lg md:text-xl text-muted mt-6 max-w-xl text-pretty">{text}</p>
        <ButtonLink href="/signup" variant="primary" size="xl" className="mt-8 w-full sm:w-auto">Create an account</ButtonLink>
      </div>
      {children}
    </div>
  </section>
);

export default CTABand;
