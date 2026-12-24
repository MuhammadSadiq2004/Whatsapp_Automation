import { ButtonLink } from './ui';

const CTABand = ({
  title = 'See how it answers your customers',
  text = 'Add a few products and try the test chat. Nothing is sent to anyone.',
}: { title?: string; text?: string }) => (
  <section className="py-16 md:py-20 bg-brand">
    <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center">
      <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-white text-balance">{title}</h2>
      <p className="text-lg text-white mt-4 text-pretty">{text}</p>
      <div className="mt-8">
        <ButtonLink href="/signup" variant="onBrand" size="lg">Create an account</ButtonLink>
      </div>
    </div>
  </section>
);

export default CTABand;
