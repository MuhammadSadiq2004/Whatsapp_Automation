import mockData from '../data/mockData.json';
import { Bot, CalendarClock, ChartLine, LayoutDashboard, Sparkles, Upload } from './Icons';
import { ButtonLink } from './ui';

const iconMap = {
  'calendar-clock': CalendarClock,
  'layout-dashboard': LayoutDashboard,
  'bot': Bot,
  'sparkles': Sparkles,
  'upload': Upload,
  'chart-line': ChartLine,
};

const Services = () => (
  <section id="services" className="py-20 bg-canvas">
    <div className="max-w-6xl mx-auto px-4 sm:px-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
        <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-ink max-w-lg text-balance">
          Everything around the chat, too
        </h2>
        <ButtonLink href="/features" className="self-start sm:self-auto">See all features</ButtonLink>
      </div>
      <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-10 mt-12">
        {mockData.services.map((service) => {
          const Icon = iconMap[service.icon as keyof typeof iconMap];
          return (
            <li key={service.id} className="border-t border-line-strong pt-5">
              <Icon className="w-5 h-5 text-brand-ink" />
              <h3 className="font-semibold text-ink mt-3">{service.title}</h3>
              <p className="text-muted mt-1.5 text-pretty">{service.description}</p>
            </li>
          );
        })}
      </ul>
    </div>
  </section>
);

export default Services;
