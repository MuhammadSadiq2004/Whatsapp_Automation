import type { ComponentType } from 'react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import {
  AlertTriangle, Book, Bot, ChartLine, Check, Inbox, Megaphone, Package, ShoppingBag, Webhook,
} from '../../components/Icons';
import { ButtonLink } from '../../components/ui';

// Only list what the app really does. Update this page when features change.
const FEATURES: { icon: ComponentType<{ className?: string }>; title: string; text: string; points: string[] }[] = [
  {
    icon: Bot, title: 'Chatbot on WhatsApp',
    text: 'Answers customers using your products and the files you upload.',
    points: ['Says so when it doesn’t know', 'Stops replying when a customer asks for a person', 'Test chat to try it before customers do'],
  },
  {
    icon: ShoppingBag, title: 'Orders',
    text: 'Customers order in the chat, and the order lands on your Orders page.',
    points: ['Sends a priced summary and waits for a YES', 'Always uses the prices you set', 'Track each order from new to completed'],
  },
  {
    icon: AlertTriangle, title: 'Complaints',
    text: 'Each complaint becomes a ticket with a category and priority.',
    points: ['Refunds and angry customers go to a person', 'Resolve tickets with a note for your team'],
  },
  {
    icon: Inbox, title: 'Shared inbox',
    text: 'See every conversation and step in when you’re needed.',
    points: ['Chats that need you come first', 'Take over from the bot, then hand back'],
  },
  {
    icon: Megaphone, title: 'Campaigns',
    text: 'Send an approved WhatsApp template to customers who agreed to hear from you.',
    points: ['Pause, resume or cancel while sending', 'See sent, delivered, read and failed counts', 'STOP unsubscribes a customer automatically'],
  },
  {
    icon: ChartLine, title: 'Support analytics',
    text: 'How many complaints came in, how many were resolved, and what they were about.',
    points: ['Most common issues', 'Complaints waiting for a person'],
  },
  {
    icon: Package, title: 'Products',
    text: 'Keep prices, stock and descriptions in one place.',
    points: ['Add products by hand', 'Import a CSV or JSON file'],
  },
  {
    icon: Book, title: 'Knowledge base',
    text: 'Upload your FAQs and your delivery and refund policies for the bot to answer from.',
    points: ['PDF, Word and text files', 'Delete a file and the bot stops using it'],
  },
  {
    icon: Webhook, title: 'Webhooks',
    text: 'Send new orders, complaints and opt-outs to your other tools.',
    points: ['Every message is signed', 'Failed deliveries are retried'],
  },
];

export default function FeaturesPage() {
  return (
    <div className="App">
      <Header />
      <main className="pt-16 bg-canvas">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="text-center max-w-2xl mx-auto">
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-ink">What it does</h1>
            <p className="text-lg text-muted mt-4">Everything here is in the app today.</p>
          </div>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-12">
            {FEATURES.map((f) => (
              <li key={f.title} className="card p-6">
                <span className="w-10 h-10 rounded-xl bg-brand-soft text-brand-ink flex items-center justify-center">
                  <f.icon className="w-5 h-5" />
                </span>
                <h2 className="text-lg font-semibold text-ink mt-4">{f.title}</h2>
                <p className="text-sm text-muted mt-1.5">{f.text}</p>
                <ul className="mt-4 space-y-2">
                  {f.points.map((p) => (
                    <li key={p} className="flex gap-2 text-sm text-ink">
                      <Check className="w-4 h-4 text-brand-ink shrink-0 mt-0.5" /> {p}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap justify-center gap-3 mt-12">
            <ButtonLink href="/signup" variant="primary" size="lg">Create an account</ButtonLink>
            <ButtonLink href="/help" size="lg">Read the setup guide</ButtonLink>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
