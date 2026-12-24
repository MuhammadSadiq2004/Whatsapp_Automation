import { Shield, User, CheckCircle } from './Icons';

const VALUES = [
  { title: 'People in Control', text: 'The bot hands tricky chats to your team, and you can take over any chat.', icon: User },
  { title: 'Privacy First', text: 'Each business can only see its own customers, chats and orders.', icon: Shield },
  { title: 'Reliability', text: 'Failed deliveries are shown with the reason, so nothing gets lost quietly.', icon: CheckCircle },
];

const VisionMission = () => (
  <section className="py-20 bg-surface border-y border-line">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-12 lg:gap-16">
      <div>
        <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-ink">Our Vision & Mission</h2>
        <p className="text-lg text-ink mt-5 text-pretty">
          To enable businesses of all sizes to build meaningful connections with their customers.
        </p>
        <p className="text-muted mt-4 text-pretty">
          We give small businesses easy tools for answering customers, taking orders and handling complaints, with a person able to step in at any time.
        </p>
      </div>
      <ul className="space-y-7">
        {VALUES.map(({ title, text, icon: Icon }) => (
          <li key={title} className="flex gap-4">
            <Icon className="w-5 h-5 text-brand-ink shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-ink">{title}</h3>
              <p className="text-muted mt-1 text-pretty">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default VisionMission;
