import { useParams, Navigate } from 'react-router-dom'
import { SectionDeck } from '../components/sections/SectionDeck'
import { CATEGORIES } from '../lib/categories'
import { CATEGORY_KEYS } from '../lib/types'
import { useAppContext } from '../contexts/AppContext'
import type { CategoryKey } from '../lib/types'
import { FeedErrorState } from '../components/layout/FeedStates'

export function SectionPage() {
  const { category } = useParams<{ category: string }>()
  const { feeds, meta, loading, feedsError } = useAppContext()

  if (!category || !(CATEGORY_KEYS as readonly string[]).includes(category)) {
    return <Navigate to="/" replace />
  }

  const catKey = category as CategoryKey
  if (feedsError && !feeds && !loading) return <FeedErrorState />

  return (
    <div className="mx-auto max-w-7xl p-4 md:p-6 lg:p-8">
      <p
        className="text-xs text-ink-3 mb-6 uppercase tracking-[0.06em]"
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        <span style={{ color: `var(${CATEGORIES[catKey].colorVar})` }}>
          {CATEGORIES[catKey].label}
        </span>
      </p>

      <SectionDeck
        section={catKey}
        stories={feeds?.sections[catKey] ?? []}
        loading={loading}
        feedHealth={meta?.feedHealth}
        lastRefreshISO={meta?.lastRefreshISO}
      />
    </div>
  )
}
