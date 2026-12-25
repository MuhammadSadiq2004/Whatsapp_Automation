import type { ReactNode } from 'react';
import Header from './Header';
import Footer from './Footer';
import SupportChat from './SupportChat';

/** Header, content and footer for every page outside the dashboard. */
export default function PublicPage({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh flex flex-col bg-surface">
      <Header />
      <main id="main" className="flex-1">{children}</main>
      <Footer />
      <SupportChat />
    </div>
  );
}

/** Page title block: same place and size on every public page except the home page. */
export function PageIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="deep">
      <div className="page py-12 md:py-16 lg:py-20">
        <h1 className="display-xl max-w-[860px]">{title}</h1>
        <p className="text-[17px] lg:text-lg leading-7 text-muted mt-4 lg:mt-5 max-w-[560px] text-pretty">{children}</p>
      </div>
    </div>
  );
}
