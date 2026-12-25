import { testPictures } from '@/lib/plans.json';

// Must match what the backend counts (billingService.use)
const GROUPS = [
  {
    title: 'Counts as one message', value: '1',
    rows: [
      { label: 'An answer from the bot', text: 'To a text, a voice message or a picture. Three pictures count as three.' },
      { label: 'A campaign message', text: 'One for each customer it goes to.' },
      { label: 'A reminder about an unconfirmed order', text: 'Only if you switch reminders on.' },
    ],
  },
  {
    title: 'Doesn’t count', value: 'Free',
    rows: [
      { label: 'Replies you type yourself', text: 'From the Inbox.' },
      { label: 'Order updates and product photos', text: 'Also when the bot sends several photos with one answer.' },
      { label: 'The test chat', text: `You can try up to ${testPictures} pictures a day.` },
    ],
  },
];

/** What uses up a plan and what is free, as two short lists. The text takes the size of `className`. */
export default function MessageCounting({ className = '' }: { className?: string }) {
  return (
    <div className={`grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-8 ${className}`}>
      {GROUPS.map((group) => (
        <div key={group.title}>
          <h3 className="pb-3 border-b-[1.5px] border-ink font-semibold">{group.title}</h3>
          <ul className="divide-y divide-dashed divide-line-strong">
            {group.rows.map((row) => (
              <li key={row.label} className="py-3 flex items-baseline justify-between gap-6">
                <div>
                  <p className="font-medium">{row.label}</p>
                  <p className="mt-0.5 text-muted text-pretty">{row.text}</p>
                </div>
                <span aria-hidden="true" className="shrink-0 font-semibold tabular-nums">{group.value}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
