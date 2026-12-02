// Loading skeleton that mirrors BriefingOfTheDay's structure: rule, title, lede, five numbered rows.
// The pulse only runs when the device allows motion.
export function BriefingSkeleton() {
  return (
    <div
      className="col-span-full mb-2 rounded-2xl border border-rule bg-surface p-4 md:p-6 lg:p-8"
      role="status"
      aria-busy="true"
      aria-label="Loading today's brief"
    >
      <div aria-hidden>
        <div className="border-t-[3px] border-ink/20" />
        <div className="mt-[3px] border-t border-ink/10" />
        <div className="mt-4 mb-5 h-9 w-44 rounded-lg bg-surface-2 motion-safe:animate-pulse" />
        <div className="mb-2 h-[18px] w-full max-w-[var(--measure)] rounded bg-surface-2 motion-safe:animate-pulse" />
        <div className="mb-6 h-[18px] w-4/5 max-w-[var(--measure)] rounded bg-surface-2 motion-safe:animate-pulse" />
        <div className="border-t border-rule">
          {([90, 82, 76, 88, 70] as const).map((w, i) => (
            <div key={i} className="grid grid-cols-[2rem_1fr] gap-x-3 border-b border-rule py-4 last:border-b-0 last:pb-0 sm:grid-cols-[2.5rem_1fr] sm:gap-x-4">
              <div className="h-7 w-5 rounded bg-surface-2 motion-safe:animate-pulse" />
              <div>
                <div className="mb-2 h-3 w-20 rounded bg-surface-2 motion-safe:animate-pulse" />
                <div className="h-5 rounded bg-surface-2 motion-safe:animate-pulse" style={{ width: `${w}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
