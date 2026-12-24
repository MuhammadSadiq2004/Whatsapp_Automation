import { Book, Bot, ChartLine, Inbox, LayoutDashboard, Megaphone, MessageCircle, Package, ShoppingBag, Users } from './Icons';
import { Logo } from './Logo';
import TaskSlips from './TaskSlips';
import { Badge, ButtonLink, Stat, StatRow } from './ui';
import { SHOPIFY_SOON } from '@/lib/release';

// The dashboard's real menu
const MENU = [
  { items: [{ label: 'Home', icon: LayoutDashboard }, { label: 'Inbox', icon: Inbox, count: 1 }, { label: 'Orders', icon: ShoppingBag }, { label: 'Support analytics', icon: ChartLine }] },
  { title: 'Your bot', items: [{ label: 'WhatsApp & bot', icon: Bot }, { label: 'Products', icon: Package }, { label: 'Knowledge base', icon: Book }] },
  { title: 'Marketing', items: [{ label: 'Campaigns', icon: Megaphone }, { label: 'Contacts', icon: Users }] },
];

const ACTIVITY = [
  { paper: 'paper-yellow', icon: ShoppingBag, title: 'Order from Ayesha', text: '2 × Classic Tee, navy, L for Rs. 3,000', time: '12 min ago', tone: 'warn', status: 'New' },
  { paper: 'paper-pink', icon: MessageCircle, title: 'Payment complaint', text: 'Paid twice and wants a refund', time: '50 min ago', tone: 'danger', status: 'Needs a person' },
] as const;

const ALSO = [
  { title: 'Order tracking', text: 'Move each order from new to completed, and message the customer at each step if you like.' },
  { title: 'Website import', text: 'Give your website’s address and choose which products to bring in.' },
  { title: 'Contact import', text: 'Bring in customers who agreed to hear from you.' },
  { title: 'Support analytics', text: 'Common complaints, and how many were resolved.' },
  { title: 'Shopify', soon: SHOPIFY_SOON, text: 'Products and stock from your shop, WhatsApp orders back into it.' },
  { title: 'Webhooks', text: 'Send new orders and complaints to your other tools.' },
];

/** The dashboard's Home page, built from the same parts as the real one. Example data, nothing can be clicked. */
const ProductPreview = () => (
  <section id="services" className="bg-canvas border-t border-line overflow-x-clip">
    <div className="page section-y">
      <h2 className="display-section">Open it and see what’s waiting</h2>
      <p className="mt-4 text-[17px] leading-7 text-muted max-w-[540px] text-pretty">
        Customers who need a person and orders to confirm come first. Everything else can wait.
      </p>

      <figure className="mt-8 lg:mt-12">
        <div className="scroll-settle rounded-xl border border-line-strong shadow-[0_16px_40px_-20px_rgb(19_29_24/0.3)] overflow-hidden flex bg-surface select-none" aria-hidden="true">
          <div className="deep hidden md:flex flex-col w-52 lg:w-56 shrink-0 px-3 py-5">
            <div className="px-3"><Logo /></div>
            <p className="mt-3 px-3 flex items-center gap-2 text-[13px] text-muted"><span className="w-2 h-2 rounded-full bg-ok" /> WhatsApp connected</p>
            {MENU.map((group, g) => (
              <div key={g} className="mt-5">
                {group.title && <p className="px-3 mb-1 text-[13px] text-muted">{group.title}</p>}
                <ul className="space-y-0.5 text-sm font-medium">
                  {group.items.map(({ label, icon: Icon, ...rest }) => (
                    <li key={label} className={`flex items-center gap-2.5 h-9 px-3 rounded-lg ${label === 'Home' ? 'bg-brand-soft text-brand-ink' : ''}`}>
                      <Icon className="w-[18px] h-[18px]" /> <span className="flex-1">{label}</span>
                      {'count' in rest && <span className="min-w-5 h-5 px-1 rounded-full bg-danger text-white text-xs font-semibold flex items-center justify-center">{rest.count}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="flex-1 min-w-0 p-4 py-6 sm:p-6 lg:p-8 space-y-7">
            <p className="display text-[22px] lg:text-[26px] leading-tight">Needs your attention</p>
            <TaskSlips
              preview
              tasks={[
                { paper: 'pink', count: '1', title: 'customer is waiting for a person', text: 'The bot has stopped replying in this chat.', action: 'Open Inbox', href: 'inbox' },
                { paper: 'yellow', count: '3', title: 'new orders to confirm', text: 'Customers have already said yes to these.', action: 'Open Orders', href: 'orders' },
              ]}
            />
            <div>
              <p className="mb-3 text-base font-semibold text-ink">Last 30 days</p>
              <StatRow label="Example numbers">
                <Stat label="Customers" value="164" hint="812 messages" />
                <Stat label="Orders" value="57" hint="3 to confirm" />
                <Stat label="Order value" value="Rs. 184,500" hint="Without cancelled" />
                <Stat label="Open complaints" value="8" hint="35 resolved" />
              </StatRow>
            </div>
            <div className="hidden sm:block">
              <p className="mb-3 text-base font-semibold text-ink">Recent activity</p>
              <ul className="border-t border-line divide-y divide-line">
                {ACTIVITY.map(({ paper, icon: Icon, title, text, time, tone, status }) => (
                  <li key={title} className="flex items-center gap-3 py-3">
                    <span className={paper}><span className="flex w-9 h-9 rounded-lg bg-surface text-ink items-center justify-center"><Icon className="w-[18px] h-[18px]" /></span></span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-ink">{title}</span>
                      <span className="block text-[13px] text-muted truncate">{text}</span>
                    </span>
                    <span className="hidden lg:block text-[13px] text-muted">{time}</span>
                    <Badge tone={tone}>{status}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <figcaption className="mt-3 text-sm text-muted">The Home page of your dashboard, with example data.</figcaption>
      </figure>

      <div className="mt-12 lg:mt-16 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-8 lg:gap-16">
        <div>
          <h3 className="display text-[22px] md:text-2xl">Also included</h3>
          <ButtonLink href="/features" size="lg" className="mt-4">See all features</ButtonLink>
        </div>
        <dl className="grid sm:grid-cols-2 gap-x-12 gap-y-6">
          {ALSO.map((f) => (
            <div key={f.title} className="border-t border-line-strong pt-4">
              <dt className="text-[17px] font-semibold text-ink">{f.title}{f.soon && <span className="ml-2 text-sm font-normal text-muted">Coming soon</span>}</dt>
              <dd className="mt-1 text-muted text-pretty">{f.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  </section>
);

export default ProductPreview;
