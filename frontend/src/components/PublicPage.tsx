import type { ReactNode } from 'react';
import Header from './Header';
import Footer from './Footer';

/** Header, content and footer for every page outside the dashboard. */
export default function PublicPage({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col bg-surface">
      <Header />
      <main id="main" className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

/** Page title block: same place and size on every public page except the home page. */
export function PageIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="deep">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-14 md:pt-24 md:pb-20">
        <h1 className="display-xl text-[2.75rem] md:text-7xl max-w-4xl">{title}</h1>
        <p className="text-lg md:text-xl text-muted mt-5 max-w-2xl text-pretty">{children}</p>
      </div>
    </div>
  );
}
