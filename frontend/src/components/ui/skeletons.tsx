/**
 * Placeholders in the shape of what is coming, so nothing jumps when it arrives.
 * Each one copies the spacing of the list or panel it stands in for.
 */

import Slip from '../Slip'
import { Skeleton, Stat, StatRow, cn } from './index'

// Text never lines up at one length
const WIDTHS = ['w-3/5', 'w-2/5', 'w-1/2', 'w-1/3', 'w-[45%]']
const width = (i: number) => WIDTHS[i % WIDTHS.length]
const times = <T,>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i))

/** Lines with something in front (a face or an icon) and a status at the end. */
export function RowsSkeleton({ rows = 4, lead, trail = true, padded }: { rows?: number; lead?: 'face' | 'icon'; trail?: boolean; padded?: boolean }) {
  return (
    <div className={cn('divide-y divide-line', padded ? 'border-b border-line' : 'border-t border-line')}>
      {times(rows, (i) => (
        <div key={i} className={cn('flex items-center gap-3 py-3', padded && 'px-4')}>
          {lead && <Skeleton className={cn('w-9 h-9 shrink-0', lead === 'face' && '!rounded-full')} />}
          <div className="flex-1 min-w-0 space-y-2 py-0.5">
            <Skeleton className={cn('h-3.5', width(i))} />
            <Skeleton className={cn('h-3', width(i + 2))} />
          </div>
          {trail && <Skeleton className="h-5 w-16 shrink-0 !rounded-full" />}
        </div>
      ))}
    </div>
  )
}

/** A table: the first column is the name, the rest hide on phones like the real ones do. */
export function TableSkeleton({ rows = 6, columns = 3, lead }: { rows?: number; columns?: number; lead?: 'face' | 'picture' }) {
  return (
    <div className="border-t border-line divide-y divide-line">
      <div className="flex items-center gap-6 h-10">
        <Skeleton className="h-3 w-16" />
        <span className="flex-1" />
        {times(columns, (i) => <Skeleton key={i} className={cn('h-3 w-14', i < columns - 1 && 'hidden sm:block')} />)}
      </div>
      {times(rows, (i) => (
        <div key={i} className="flex items-center gap-6 py-3">
          <div className="flex-1 min-w-0 flex items-center gap-3">
            {lead && <Skeleton className={cn('shrink-0', lead === 'face' ? 'hidden sm:block w-9 h-9 !rounded-full' : 'w-10 h-10 !rounded-lg')} />}
            <div className="flex-1 min-w-0 space-y-2">
              <Skeleton className={cn('h-3.5', width(i))} />
              <Skeleton className={cn('h-3', width(i + 3))} />
            </div>
          </div>
          {times(columns, (c) => <Skeleton key={c} className={cn('h-4 w-14', c < columns - 1 && 'hidden sm:block')} />)}
        </div>
      ))}
    </div>
  )
}

/** The home page: what needs attention, the numbers, and what happened last. */
export function HomeSkeleton({ prompt }: { prompt?: boolean }) {
  return (
    <>
      <TasksSkeleton />
      {prompt && (
        <div className="rounded-2xl bg-canvas p-5 sm:p-6 flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="flex-1 basis-64 flex flex-col">
            <Skeleton className="h-4 my-1 w-48" />
            <Skeleton className="h-3.5 mt-[5px] mb-[3px] w-full max-w-lg" />
            <Skeleton className="sm:hidden h-3.5 my-[3px] w-full" />
            <Skeleton className="sm:hidden h-3.5 my-[3px] w-1/3" />
          </div>
          <Skeleton className="h-9 w-32 !rounded-lg" />
        </div>
      )}
      <div>
        <Skeleton className="h-5 w-32 mb-5" />
        <StatRow label="Numbers">{['Customers', 'Orders', 'Order value', 'Open complaints'].map((label) => <Stat key={label} label={label} value="" loading />)}</StatRow>
        <div className="pt-[15px] pb-[3px]"><Skeleton className="h-3.5 w-52" /></div>
      </div>
      <div>
        <Skeleton className="h-5 w-36 mb-5" />
        <RowsSkeleton lead="icon" />
      </div>
    </>
  )
}

function TasksSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {times(2, (i) => (
        <div key={i} className={cn(i > 0 && 'hidden sm:block')}>
          <Slip paper="white">
            <div className="flex items-start gap-4">
              <Skeleton className="w-9 h-11" />
              <div className="flex-1 space-y-2.5 pt-1"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3.5 w-4/5" /></div>
            </div>
            <Skeleton className="mt-5 h-9 w-28 !rounded-lg" />
          </Slip>
        </div>
      ))}
    </div>
  )
}

/** Orders as sheets from the order book. */
export function OrdersSkeleton() {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Skeleton className="h-9 w-72 max-w-full !rounded-lg" />
        <Skeleton className="h-9 w-full sm:w-64 sm:ml-auto !rounded-lg" />
      </div>
      <Skeleton className="mt-6 mb-4 h-9 w-52" />
      <div className="grid gap-x-6 gap-y-7 items-start sm:grid-cols-2 xl:grid-cols-3">
        {times(3, (i) => (
          <Slip key={i} paper="white" className={cn(i === 1 && 'hidden sm:block', i === 2 && 'hidden xl:block')}>
            <div className="flex justify-between gap-3 border-b-[1.5px] border-line-strong pb-3"><Skeleton className="h-5 w-2/5" /><Skeleton className="h-5 w-14" /></div>
            <Skeleton className="mt-3 h-3 w-1/2" />
            <div className="mt-5 space-y-3">
              {times(2, (r) => <div key={r} className="flex justify-between gap-4"><Skeleton className={cn('h-3.5', width(i + r))} /><Skeleton className="h-3.5 w-14" /></div>)}
            </div>
            <Skeleton className="mt-4 h-3.5 w-4/5" />
            <div className="mt-5 flex items-center justify-between border-t border-dashed border-line-strong pt-3.5"><Skeleton className="h-4 w-12" /><Skeleton className="h-6 w-24" /></div>
            <div className="mt-5 flex gap-2"><Skeleton className="h-9 flex-1 !rounded-lg" /><Skeleton className="h-9 w-9 !rounded-lg" /><Skeleton className="h-9 w-9 !rounded-lg" /></div>
          </Slip>
        ))}
      </div>
    </>
  )
}

/** The products list with its search, as a table or as cards. */
export function ProductsSkeleton({ cards }: { cards: boolean }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Skeleton className="h-9 w-full sm:w-72 !rounded-lg" />
        <Skeleton className="h-9 w-40 sm:ml-auto !rounded-lg" />
      </div>
      {cards ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4">
          {times(6, (i) => (
            <div key={i} className="card overflow-hidden">
              <Skeleton className="aspect-[4/3] !rounded-none" />
              <div className="p-4 space-y-3"><Skeleton className={cn('h-4', width(i))} /><Skeleton className="h-3.5 w-4/5" /><Skeleton className="h-5 w-24" /></div>
            </div>
          ))}
        </div>
      ) : <TableSkeleton lead="picture" />}
    </>
  )
}

/** Message bubbles on both sides, under the customer's name. */
export function ChatSkeleton() {
  const bubbles = ['w-3/5 h-10', 'w-1/2 h-16', 'w-2/5 h-10', 'w-3/5 h-20', 'w-1/3 h-10']
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-3 px-4 h-16 border-b border-line shrink-0">
        <Skeleton className="w-9 h-9 !rounded-full shrink-0" />
        <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-3 w-20" /></div>
        <Skeleton className="h-8 w-24 !rounded-lg" />
      </div>
      <div className="flex-1 min-h-0 overflow-hidden px-4 py-6 space-y-4 bg-canvas">
        {bubbles.map((size, i) => <Skeleton key={i} className={cn('max-w-sm !rounded-2xl', size, i % 2 === 1 && 'ml-auto')} />)}
      </div>
      <div className="flex gap-2 p-3 border-t border-line"><Skeleton className="h-10 flex-1 !rounded-lg" /><Skeleton className="h-10 w-10 !rounded-lg" /></div>
    </div>
  )
}

/** Campaigns and webhooks: a name, a status, and a block of details. */
export function PanelsSkeleton({ rows = 2, figures }: { rows?: number; figures?: boolean }) {
  return (
    <div className="border-y border-line divide-y divide-line">
      {times(rows, (i) => (
        <div key={i} className="py-6 space-y-5">
          <div className="flex justify-between gap-3">
            <div className="flex-1 space-y-2"><Skeleton className={cn('h-4', width(i))} /><Skeleton className="h-3 w-1/2" /></div>
            <Skeleton className="h-5 w-20 !rounded-full" />
          </div>
          {figures ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {times(4, (f) => <div key={f} className="space-y-2"><Skeleton className="h-3 w-14" /><Skeleton className="h-5 w-20" /><Skeleton className="h-1.5 w-full !rounded-full" /></div>)}
            </div>
          ) : <div className="flex flex-wrap gap-2">{times(3, (f) => <Skeleton key={f} className="h-5 w-24 !rounded-full" />)}</div>}
          <div className="flex gap-2"><Skeleton className="h-8 w-20 !rounded-lg" /><Skeleton className="h-8 w-24 !rounded-lg" /></div>
        </div>
      ))}
    </div>
  )
}

/** Message templates. */
export function TemplatesSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {times(3, (i) => (
        <div key={i} className="card p-5 space-y-4">
          <div className="flex justify-between gap-2"><div className="flex-1 space-y-2"><Skeleton className="h-4 w-3/5" /><Skeleton className="h-3 w-2/5" /></div><Skeleton className="h-5 w-20 !rounded-full" /></div>
          <Skeleton className="h-24 !rounded-2xl" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  )
}

/** The complaints chart and the two lists under it. */
export function ChartsSkeleton() {
  const bars = [40, 65, 30, 80, 55, 25, 70, 45, 90, 60, 35, 50]
  return (
    <div className="space-y-10">
      <RowsSkeleton rows={2} />
      <div>
        <Skeleton className="h-4 w-32 mb-6" />
        <div className="flex items-end gap-2 sm:gap-4 h-44 border-b border-line">
          {bars.map((h, i) => <span key={i} className="flex-1" style={{ height: `${h}%` }}><Skeleton className="h-full !rounded-b-none" /></span>)}
        </div>
      </div>
      <div className="grid gap-10 lg:gap-16 lg:grid-cols-2">
        {times(2, (c) => <div key={c} className="space-y-5"><Skeleton className="h-4 w-32" />{times(3, (i) => <div key={i} className="space-y-2"><Skeleton className={cn('h-3.5', width(i + c))} /><Skeleton className="h-2" /></div>)}</div>)}
      </div>
    </div>
  )
}

/** The plan slip and the plans to choose from. */
export function PlanSkeleton() {
  return (
    <div className="space-y-10">
      <div className="max-w-xl">
        <Slip paper="white">
          <div className="flex justify-between border-b-[1.5px] border-line-strong pb-3"><Skeleton className="h-5 w-28" /><Skeleton className="h-5 w-14" /></div>
          <Skeleton className="mt-5 h-3.5 w-2/5" />
          <Skeleton className="mt-3 h-2.5 !rounded-full" />
          <Skeleton className="mt-5 h-4 w-1/2" />
          <Skeleton className="mt-3 h-3.5 w-4/5" />
        </Slip>
      </div>
      <div>
        <Skeleton className="h-5 w-36" />
        <div className="mt-4 rounded-xl border border-line divide-y divide-line">
          {times(3, (i) => (
            <div key={i} className="px-4 sm:px-5 py-4 flex items-center justify-between gap-6">
              <div className="space-y-2"><Skeleton className="h-4 w-24" /><Skeleton className="h-3 w-28" /></div>
              <Skeleton className="h-5 w-24" />
              <Skeleton className="hidden sm:block h-9 w-44 !rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** The voices a bot can have. */
export function StylesSkeleton() {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {times(4, (i) => <div key={i} className="rounded-xl border border-line p-4 space-y-3"><Skeleton className={cn('h-4', width(i + 1))} /><Skeleton className="h-14 !rounded-2xl" /></div>)}
    </div>
  )
}

/** A form: labels with their fields. */
export function FormSkeleton({ fields = 3 }: { fields?: number }) {
  return <div className="space-y-5">{times(fields, (i) => <div key={i} className="space-y-2"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-10 !rounded-lg" /></div>)}</div>
}

/** Facts in two columns, such as the connected number. */
export function FactsSkeleton() {
  return <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4">{times(4, (i) => <div key={i} className="space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className={cn('h-4', width(i))} /></div>)}</div>
}

/** A screenshot on its way. */
export function PictureSkeleton() {
  return <div className="space-y-2"><Skeleton className="h-3 w-36" /><Skeleton className="h-64 w-44 !rounded-lg" /></div>
}
