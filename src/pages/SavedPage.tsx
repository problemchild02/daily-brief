import { Link } from 'react-router-dom'
import { Bookmark, BookmarkCheck, Download, ExternalLink, ShieldCheck } from 'lucide-react'
import { CATEGORIES } from '../lib/categories'
import { useAppContext } from '../contexts/AppContext'
import type { BookmarkMeta } from '../hooks/useBookmarks'
import { downloadMarkdown } from '../lib/exportMarkdown'

const BUCKETS = ['Today', 'This week', 'Earlier this month', 'Older'] as const
type Bucket = (typeof BUCKETS)[number]

function timeBucket(savedAt: string): Bucket {
  const diffDays = (Date.now() - new Date(savedAt).getTime()) / 86_400_000
  if (diffDays < 1)  return 'Today'
  if (diffDays < 7)  return 'This week'
  if (diffDays < 30) return 'Earlier this month'
  return 'Older'
}

export function SavedPage() {
  const { bookmarksList, toggleBookmark } = useAppContext()

  const grouped = bookmarksList.reduce<Record<Bucket, BookmarkMeta[]>>(
    (acc, bm) => { acc[timeBucket(bm.savedAt)].push(bm); return acc },
    { Today: [], 'This week': [], 'Earlier this month': [], Older: [] },
  )

  function handleRemove(bm: BookmarkMeta) {
    // toggleBookmark only reads sourceUrl when removing an existing bookmark
    toggleBookmark({
      id: bm.urlHash,
      section: bm.category,
      headline: bm.headline,
      hook: '',
      summary: '',
      source: bm.source,
      sourceUrl: bm.url,
      dateLabel: '',
      publishedAt: bm.savedAt,
      wordCount: 0,
      tags: [],
      priority: 'medium',
    })
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <h1 className="font-serif text-step-3 font-semibold text-ink tracking-[-0.015em]">
          Saved
        </h1>
        {bookmarksList.length > 0 && (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-ink-3" style={{ fontFamily: 'var(--font-sans)' }}>
              {bookmarksList.length} {bookmarksList.length === 1 ? 'story' : 'stories'} bookmarked
            </p>
            <button
              type="button"
              onClick={() => downloadMarkdown(bookmarksList)}
              className="inline-flex items-center gap-2 rounded-lg border border-rule bg-surface-2 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              style={{ minHeight: 44, padding: '0 16px', fontFamily: 'var(--font-sans)' }}
            >
              <Download size={15} aria-hidden />
              Export Markdown
            </button>
          </div>
        )}
        <p
          className="mt-3 flex items-start gap-2 rounded-lg border border-rule bg-surface-2 text-[13px] leading-relaxed text-ink-2"
          style={{ padding: '10px 12px', fontFamily: 'var(--font-sans)' }}
        >
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-ink-3" aria-hidden />
          <span>
            Saved stories live only in this browser, with no account or login. On a shared or public computer, export them
            to a Markdown file and clear this browser's site data when you finish.
          </span>
        </p>
      </div>

      {bookmarksList.length === 0 ? (
        <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-20 text-center">
          <Bookmark size={36} className="text-ink-3" strokeWidth={1.5} aria-hidden />
          <p className="font-serif text-step-1 text-ink-2">Nothing saved yet</p>
          <p className="text-[14px] leading-relaxed text-ink-3" style={{ fontFamily: 'var(--font-sans)' }}>
            Tap the bookmark on any story and it will wait for you here. Saved stories stay on this device only.
          </p>
          <Link
            to="/"
            className="mt-2 inline-flex min-h-11 items-center rounded-lg bg-accent px-5 text-[14px] font-medium text-canvas transition-opacity hover:opacity-90"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            Back to the front page
          </Link>
        </div>
      ) : (
        <div className="space-y-10">
          {BUCKETS.map(bucket => {
            const items = grouped[bucket]
            if (!items.length) return null
            return (
              <section key={bucket} aria-label={bucket}>
                <h2
                  className="text-xs font-semibold uppercase tracking-[0.06em] mb-3"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink-3)' }}
                >
                  {bucket}
                </h2>
                <div className="flex flex-col">
                  {items.map(bm => (
                    <article
                      key={bm.urlHash}
                      className="flex items-center gap-3 border-b border-rule px-1 -mx-1 py-3 transition-colors hover:bg-surface-2 sm:py-2.5"
                      style={{ minHeight: '52px' }}
                      aria-label={bm.headline}
                    >
                      <span
                        className="type-kicker hidden w-[5.5rem] shrink-0 text-right sm:block"
                        style={{ color: `var(${CATEGORIES[bm.category].colorVar})` }}
                      >
                        {CATEGORIES[bm.category].label}
                      </span>
                      <div className="min-w-0 flex-1">
                        {/* On a phone the section and source sit under the headline,
                            so the remove button has somewhere to live. */}
                        <p className="type-kicker mb-1 sm:hidden" style={{ color: `var(${CATEGORIES[bm.category].colorVar})` }}>
                          {CATEGORIES[bm.category].label}
                          <span className="font-mono font-normal normal-case tracking-normal text-ink-3"> · {bm.source}</span>
                        </p>
                        <a
                          href={bm.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-serif text-step-0 font-semibold leading-snug text-ink hover:text-accent"
                        >
                          {bm.headline}
                        </a>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 font-mono text-xs text-ink-3">
                        <span className="hidden sm:inline">{bm.source}</span>
                        <a
                          href={bm.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Open in new tab"
                          className="hidden h-11 w-11 shrink-0 items-center justify-center -my-2 transition-colors hover:text-ink sm:inline-flex"
                        >
                          <ExternalLink size={12} />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleRemove(bm)}
                          aria-label={`Remove bookmark: ${bm.headline}`}
                          aria-pressed
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center -my-2 rounded transition-colors hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                        >
                          <BookmarkCheck size={16} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
