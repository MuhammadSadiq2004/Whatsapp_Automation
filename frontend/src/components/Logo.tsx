export const APP_NAME = 'Chatslip'

/** The app's mark: a chat bubble that ends in the torn edge of an order slip. Same drawing as app/icon.svg. */
export function LogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-brand" />
      <path d="M5.5 7H23a2 2 0 012 2v16l-2.7-2.4-2.6 2.4-2.7-2.4-2.7 2.4-2.6-2.4L9 25V11.5z" className="fill-on-brand" />
      <path d="M12.8 14.6l3 3 5.4-5.8" fill="none" className="stroke-brand" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Logo({ large }: { large?: boolean }) {
  return (
    <span className={`inline-flex items-center font-bold ${large ? 'gap-2.5 text-xl md:text-[22px]' : 'gap-2.5 text-lg'} tracking-tight [font-stretch:112%] text-ink whitespace-nowrap`}>
      <LogoMark className={large ? 'w-8 h-8 md:w-9 md:h-9' : 'w-8 h-8'} /> {APP_NAME}
    </span>
  )
}
