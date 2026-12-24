import { Inbox, LayoutDashboard, Bot, Package, Megaphone, ShoppingBag, MessageCircle } from './Icons';
import { Logo } from './Logo';
import TaskSlips from './TaskSlips';
import { Badge, ButtonLink, Stat, StatRow } from './ui';

const MENU = [
  { label: 'Home', icon: LayoutDashboard },
  { label: 'Inbox', icon: Inbox },
  { label: 'Orders', icon: ShoppingBag },
  { label: 'WhatsApp & bot', icon: Bot },
  { label: 'Products', icon: Package },
  { label: 'Campaigns', icon: Megaphone },
];

const ALSO = [
  { title: 'Order tracking', text: 'Move each order from new to completed.' },
  { title: 'Contact import', text: 'Bring in customers who agreed to hear from you.' },
  { title: 'Support analytics', text: 'Common complaints, and how many were resolved.' },
  { title: 'Webhooks', text: 'Send new orders and complaints to your other tools.' },
];

/** The dashboard's Home page, built from the same parts as the real one. Example data, nothing can be clicked. */
const ProductPreview = () => (
  <section id="services" className="bg-canvas border-t border-line overflow-x-clip">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 md:py-28">
      <div className="grid lg:grid-cols-2 gap-x-16 gap-y-4 items-end">
        <h2 className="display text-4xl md:text-5xl">Open it and see what’s waiting</h2>
        <p className="text-lg text-muted max-w-md text-pretty">
          Customers who need a person and orders to confirm come first. Everything else can wait.
        </p>
      </div>

      <figure className="mt-10 md:mt-14">
        <div className="rounded-2xl border border-line-strong shadow-pop overflow-hidden flex bg-surface select-none" aria-hidden="true">
          <div className="deep hidden md:block w-52 shrink-0 p-4">
            <Logo />
            <ul className="mt-6 space-y-1 text-sm font-medium">
              {MENU.map(({ label, icon: Icon }, i) => (
                <li key={label} className={`flex items-center gap-2.5 h-9 px-2.5 rounded-lg ${i === 0 ? 'bg-brand-soft text-brand-ink' : ''}`}>
                  <Icon className="w-[18px] h-[18px]" /> {label}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex-1 min-w-0 p-4 sm:p-8 space-y-8">
            <p className="display text-2xl sm:text-3xl">Needs your attention</p>
            <TaskSlips
              preview
              tasks={[
                { paper: 'pink', count: '1', title: 'customer is waiting for a person', text: 'The bot has stopped replying in this chat.', action: 'Open Inbox', href: 'inbox' },
                { paper: 'yellow', count: '3', title: 'new orders to confirm', text: 'Customers have already said yes to these.', action: 'Open Orders', href: 'orders' },
              ]}
            />
            <StatRow label="Example numbers">
              <Stat label="Customers" value="164" hint="812 messages" />
              <Stat label="Orders" value="57" hint="3 to confirm" />
              <Stat label="Order value" value="Rs. 184,500" hint="Without cancelled orders" />
              <Stat label="Open complaints" value="8" hint="35 resolved" />
            </StatRow>
            <ul className="hidden sm:block border-t border-line divide-y divide-line text-sm">
              <li className="flex items-center gap-3 pt-3">
                <span className="paper-yellow"><span className="flex w-8 h-8 rounded-md bg-surface text-ink items-center justify-center"><ShoppingBag className="w-4 h-4" /></span></span>
                <span className="flex-1 font-medium">2 × Classic Tee, navy, L</span>
                <Badge tone="warn">New</Badge>
              </li>
              <li className="flex items-center gap-3 py-3">
                <span className="paper-pink"><span className="flex w-8 h-8 rounded-md bg-surface text-ink items-center justify-center"><MessageCircle className="w-4 h-4" /></span></span>
                <span className="flex-1 font-medium">Paid twice and wants a refund</span>
                <Badge tone="danger">Needs a person</Badge>
              </li>
            </ul>
          </div>
        </div>
        <figcaption className="mt-4 text-sm text-muted">The Home page of your dashboard, with example data.</figcaption>
      </figure>

      <div className="mt-14 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] gap-8">
        <div>
          <h3 className="text-xl font-semibold text-ink">Also included</h3>
          <ButtonLink href="/features" className="mt-4">See all features</ButtonLink>
        </div>
        <dl className="grid sm:grid-cols-2 gap-x-10 gap-y-6">
          {ALSO.map((f) => (
            <div key={f.title}>
              <dt className="font-semibold text-ink">{f.title}</dt>
              <dd className="text-muted mt-1 text-pretty">{f.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  </section>
);

export default ProductPreview;
