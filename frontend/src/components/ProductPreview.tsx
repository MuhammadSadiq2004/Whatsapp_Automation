import { Book, Bot, FileText, Inbox, LayoutDashboard, Megaphone, MessageCircle, Package, ShoppingBag, Users } from './Icons';
import { Logo } from './Logo';
import TaskSlips from './TaskSlips';
import { Badge, ButtonLink, Stat, StatRow } from './ui';

// The dashboard's real menu
const MENU = [
  { items: [{ label: 'Home', icon: LayoutDashboard }, { label: 'Inbox', icon: Inbox, count: 1 }, { label: 'Orders', icon: ShoppingBag }] },
  { title: 'Your bot', items: [{ label: 'WhatsApp & bot', icon: Bot }, { label: 'Products', icon: Package }, { label: 'Knowledge base', icon: Book }] },
  { title: 'Marketing', items: [{ label: 'Campaigns', icon: Megaphone }, { label: 'Contacts', icon: Users }, { label: 'Templates', icon: FileText }] },
];

const ACTIVITY = [
  { paper: 'paper-yellow', icon: ShoppingBag, title: 'Order from Ayesha', text: '2 × Classic Tee, navy, L · Rs. 3,000', time: '12 min ago', tone: 'warn', status: 'New' },
  { paper: 'paper-pink', icon: MessageCircle, title: 'Payment complaint', text: 'Paid twice and wants a refund', time: '50 min ago', tone: 'danger', status: 'Needs a person' },
] as const;

const ALSO = [
  { title: 'Order tracking', text: 'Move each order from new to completed.' },
  { title: 'Contact import', text: 'Bring in customers who agreed to hear from you.' },
  { title: 'Support analytics', text: 'Common complaints, and how many were resolved.' },
  { title: 'Webhooks', text: 'Send new orders and complaints to your other tools.' },
];

/** The dashboard's Home page, built from the same parts as the real one. Example data, nothing can be clicked. */
const ProductPreview = () => (
  <section id="services" className="bg-surface border-t border-line overflow-x-clip">
    <div className="page py-16 md:py-24 lg:py-32">
      <h2 className="display text-4xl md:text-6xl max-w-4xl">Open it and see what’s waiting</h2>
      <p className="mt-6 text-lg md:text-xl text-muted max-w-xl text-pretty">
        Customers who need a person and orders to confirm come first. Everything else can wait.
      </p>

      <figure className="mt-10 md:mt-16">
        <div className="rounded-xl border border-line-strong shadow-pop overflow-hidden flex bg-surface select-none" aria-hidden="true">
          <div className="deep hidden md:flex flex-col w-60 lg:w-64 shrink-0 px-4 py-6">
            <div className="px-2"><Logo /></div>
            <p className="mt-4 px-3 flex items-center gap-2 text-sm text-muted"><span className="w-2 h-2 rounded-full bg-ok" /> WhatsApp connected</p>
            {MENU.map((group, g) => (
              <div key={g} className="mt-6">
                {group.title && <p className="px-3 mb-2 text-sm text-muted">{group.title}</p>}
                <ul className="space-y-1 text-[15px] font-medium">
                  {group.items.map(({ label, icon: Icon, ...rest }) => (
                    <li key={label} className={`flex items-center gap-3 h-10 px-3 rounded-lg ${label === 'Home' ? 'bg-brand-soft text-brand-ink' : ''}`}>
                      <Icon className="w-5 h-5" /> <span className="flex-1">{label}</span>
                      {'count' in rest && <span className="min-w-6 h-6 px-1.5 rounded-full bg-danger text-white text-[13px] font-semibold flex items-center justify-center">{rest.count}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="flex-1 min-w-0 p-4 py-6 sm:p-8 lg:p-10 space-y-8 lg:space-y-10">
            <p className="display text-2xl sm:text-4xl">Needs your attention</p>
            <TaskSlips
              preview
              tasks={[
                { paper: 'pink', count: '1', title: 'customer is waiting for a person', text: 'The bot has stopped replying in this chat.', action: 'Open Inbox', href: 'inbox' },
                { paper: 'yellow', count: '3', title: 'new orders to confirm', text: 'Customers have already said yes to these.', action: 'Open Orders', href: 'orders' },
              ]}
            />
            <div>
              <p className="mb-4 text-lg font-semibold text-ink">Last 30 days</p>
              <StatRow label="Example numbers">
                <Stat label="Customers" value="164" hint="812 messages" />
                <Stat label="Orders" value="57" hint="3 to confirm" />
                <Stat label="Order value" value="Rs. 184,500" hint="Without cancelled" />
                <Stat label="Open complaints" value="8" hint="35 resolved" />
              </StatRow>
            </div>
            <div className="hidden sm:block">
              <p className="mb-4 text-lg font-semibold text-ink">Recent activity</p>
              <ul className="border-t border-line divide-y divide-line">
                {ACTIVITY.map(({ paper, icon: Icon, title, text, time, tone, status }) => (
                  <li key={title} className="flex items-center gap-4 py-4">
                    <span className={paper}><span className="flex w-10 h-10 rounded-lg bg-surface text-ink items-center justify-center"><Icon className="w-5 h-5" /></span></span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold text-ink">{title}</span>
                      <span className="block text-[15px] text-muted truncate">{text}</span>
                    </span>
                    <span className="hidden lg:block text-sm text-muted">{time}</span>
                    <Badge tone={tone}>{status}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <figcaption className="mt-4 text-muted">The Home page of your dashboard, with example data.</figcaption>
      </figure>

      <div className="mt-16 lg:mt-24 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-8 lg:gap-16">
        <div>
          <h3 className="display text-2xl md:text-3xl">Also included</h3>
          <ButtonLink href="/features" size="lg" className="mt-6">See all features</ButtonLink>
        </div>
        <dl className="grid sm:grid-cols-2 gap-x-12 gap-y-8">
          {ALSO.map((f) => (
            <div key={f.title} className="border-t-2 border-ink pt-4">
              <dt className="text-xl font-semibold text-ink">{f.title}</dt>
              <dd className="mt-2 text-[17px] leading-7 text-muted text-pretty">{f.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  </section>
);

export default ProductPreview;
