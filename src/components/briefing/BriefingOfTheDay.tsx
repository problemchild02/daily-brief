import { useCallback, useState } from 'react'
import { RefreshCw, Check, AlertCircle, Newspaper } from 'lucide-react'
import { clsx } from 'clsx'
import { CATEGORIES } from '../../lib/categories'
import { relativeTime } from '../../lib/dateFormat'
import { readPat, dispatchWorkflow } from '../../lib/githubWorkflow'
import { BriefingSkeleton } from './BriefingSkeleton'
import type { BriefingJson, CategoryKey } from '../../lib/types'

interface BriefingOfTheDayProps {
  briefing: BriefingJson | null
  loading?: boolean
}

type RegenerateStatus = 'idle' | 'running' | 'ok' | 'error'

export function BriefingOfTheDay({ briefing, loading = false }: BriefingOfTheDayProps) {
  const [regenStatus, setRegenStatus] = useState<RegenerateStatus>('idle')
  const [regenError, setRegenError] = useState('')
  const hasPat = Boolean(readPat())
  const hasBullets = briefing && briefing.bullets.length > 0

  const handleRegenerate = useCallback(async () => {
    const pat = readPat()
    if (!pat) return
    setRegenStatus('running')
    setRegenError('')
    const result = await dispatchWorkflow(pat)
    if (result.ok) {
      setRegenStatus('ok')
    } else {
      setRegenStatus('error')
      setRegenError(result.error ?? 'Unknown error')
    }
  }, [])

  if (loading) {
    return <BriefingSkeleton />
  }

  // Empty state: the brief is written by the refresh job, so say when it will appear.
  if (!hasBullets) {
    return (
      <section aria-labelledby="brief-title" className="col-span-full mb-2 rounded-2xl border border-rule bg-surface p-4 md:p-6 lg:p-8">
        <div className="mb-4 border-t-[3px] border-ink" aria-hidden />
        <h2
          id="brief-title"
          className="font-display font-semibold text-ink"
          style={{ fontSize: 'var(--step-3)', letterSpacing: '-0.02em', lineHeight: 1.1 }}
        >
          Today's Brief
        </h2>
        <div className="mt-4 flex items-start gap-3 text-ink-3">
          <Newspaper size={20} strokeWidth={1.5} className="mt-0.5 shrink-0" aria-hidden />
          <p className="max-w-prose font-reading text-[15px] leading-relaxed text-ink-2">
            Today's brief has not been written yet. It appears after the next refresh
            {hasPat ? ', or you can write it now.' : '.'}
          </p>
        </div>
        {hasPat && (
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={regenStatus === 'running'}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-surface-2 px-3.5 text-ink-2 transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}
          >
            <RefreshCw size={13} aria-hidden className={regenStatus === 'running' ? 'motion-safe:animate-spin' : ''} />
            {regenStatus === 'running' ? 'Starting…' : 'Write it now'}
          </button>
        )}
        <span role="status" className="sr-only">{regenStatus === 'ok' ? 'Started. The brief will appear after the next refresh.' : ''}</span>
        {regenStatus === 'error' && (
          <p role="alert" className="mt-3 flex items-center gap-1.5 font-mono text-xs text-accent">
            <AlertCircle size={13} aria-hidden /> {regenError || 'That did not work. Try again in a minute.'}
          </p>
        )}
      </section>
    )
  }

  const timeAgo = briefing.generatedAt ? relativeTime(briefing.generatedAt) : null

  return (
    <section aria-labelledby="brief-title" className="col-span-full mb-2 rounded-2xl border border-rule bg-surface p-4 md:p-6 lg:p-8">
      {/* Newspaper double rule: heavy over hairline */}
      <div aria-hidden>
        <div className="border-t-[3px] border-ink" />
        <div className="mt-[3px] border-t border-ink/60" />
      </div>

      {/* Header */}
      <div className="mt-4 mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <div className="flex items-baseline gap-3">
          <h2
            id="brief-title"
            className="font-display font-semibold text-ink"
            style={{ fontSize: 'var(--step-3)', letterSpacing: '-0.02em', lineHeight: 1.1 }}
          >
            Today's Brief
          </h2>
          {timeAgo && (
            <time
              dateTime={briefing.generatedAt}
              style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--ink-3)' }}
            >
              {timeAgo}
            </time>
          )}
        </div>

        {hasPat && (
          <div className="flex shrink-0 items-center gap-2">
            <span role="status" className="flex items-center gap-1 font-mono text-xs text-ink-3">
              {regenStatus === 'ok' && (<><Check size={13} aria-hidden /> Started</>)}
            </span>
            {regenStatus === 'error' && (
              <span role="alert" className="flex items-center gap-1 font-mono text-xs text-accent">
                <AlertCircle size={13} aria-hidden /> {regenError || 'Failed'}
              </span>
            )}
            <button
              type="button"
              onClick={handleRegenerate}
              disabled={regenStatus === 'running'}
              aria-label="Regenerate briefing"
              className={clsx(
                'flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition-colors',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent',
                regenStatus === 'running'
                  ? 'cursor-not-allowed bg-surface-2 text-ink-3'
                  : 'bg-surface-2 text-ink-2 hover:text-ink',
              )}
              style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}
            >
              <RefreshCw size={12} aria-hidden className={regenStatus === 'running' ? 'motion-safe:animate-spin' : ''} />
              Regenerate
            </button>
          </div>
        )}
      </div>

      {/* Editor's summary: the lede, set a size up from body copy */}
      {briefing.summary && (
        <p
          className="mb-6 max-w-[var(--measure)] text-ink-2"
          style={{ fontFamily: 'var(--font-reading)', fontSize: 'clamp(1rem, 0.97rem + 0.15vw, 1.0625rem)', lineHeight: 1.65 }}
        >
          {briefing.summary}
        </p>
      )}

      {/* The five items: a hanging numeral, the section as a small label, then the line */}
      <ol className="border-t border-rule">
        {briefing.bullets.map((bullet, i) => {
          const cat = CATEGORIES[bullet.category as CategoryKey]
          return (
            <li key={i} className="grid grid-cols-[2rem_1fr] gap-x-3 border-b border-rule py-4 last:border-b-0 last:pb-0 sm:grid-cols-[2.5rem_1fr] sm:gap-x-4">
              <span
                aria-hidden
                className="font-display font-semibold tabular-nums"
                style={{ fontSize: 'var(--step-2)', lineHeight: 1, color: 'var(--accent)' }}
              >
                {i + 1}
              </span>
              <div className="min-w-0 max-w-[var(--measure)]">
                {cat && (
                  <p className="type-kicker mb-1.5" style={{ color: `var(${cat.colorVar})` }}>
                    {cat.label}
                  </p>
                )}
                <a
                  href={bullet.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-ink underline decoration-transparent decoration-1 underline-offset-4 transition-colors hover:text-accent hover:decoration-current focus-visible:decoration-current"
                  style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(1.0625rem, 1.02rem + 0.2vw, 1.1875rem)', lineHeight: 1.4, fontWeight: 500 }}
                >
                  {bullet.text}
                  <span className="sr-only"> (opens the story in a new tab)</span>
                </a>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
