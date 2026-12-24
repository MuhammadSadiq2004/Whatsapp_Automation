export const APP_NAME = 'Karoobaat'

/**
 * The app's mark: a K made of a mehrab arch and two brush strokes. Same drawing as app/icon.svg.
 * Its colours are fixed: on the green sidebar the tile blends in and the K stands alone.
 */
export function LogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#0B3D2B" />
      <g transform="translate(2.1 2.5) scale(.92)">
        <path d="M12 28.5V18.5C9.8 17 9.8 14.5 11.5 13C14.5 10.5 17 9 18.5 4.5C20 9 22.5 10.5 25.5 13C27.2 14.5 27.2 17 25 18.5V24.8C20.5 26.5 15.8 26.8 12 28.5ZM10 58C7 47 13 36.5 25 35.5C39 34.5 40 51.5 57 52.5C48 60 35 57.5 28.5 48.5C22 45.5 13.5 49 10 58Z" fill="#FBF8F0" />
        <path d="M8 38C12 31 21 29.5 29 26C39 21.5 42 10.5 57 11.5C49 14.5 48 22 41 27.5C31 35 17 30.5 8 38Z" fill="#FFD14D" />
      </g>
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
