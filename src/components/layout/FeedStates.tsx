import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { WifiOff, AlertTriangle, RefreshCw } from 'lucide-react'
import { SkeletonCard } from '../cards/SkeletonCard'
import { useAppContext } from '../../contexts/AppContext'

// Shared loading / empty / error / offline states. Presentation only: the fetching
// itself still lives in App.tsx (retryFeeds just bumps its existing fetchKey).

export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  return online
}

export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-rule bg-surface-2 px-4 py-2 text-center font-mono text-xs text-ink-2 print:hidden"
    >
      <WifiOff size={14} aria-hidden />
      You are offline. Stories already loaded stay readable; new ones arrive when you reconnect.
    </div>
  )
}

export function StateMessage({ icon, title, children, action, alert = false }: {
  alert?: boolean
  icon: ReactNode
  title: string
  children?: ReactNode
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div role={alert ? 'alert' : 'status'} className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-16 text-center">
      <div className="text-ink-3" aria-hidden>{icon}</div>
      <p className="font-serif text-step-1 text-ink-2">{title}</p>
      {children && <p className="font-sans text-sm leading-relaxed text-ink-3">{children}</p>}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-1 inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-5 text-canvas transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          style={{ fontFamily: 'var(--font-sans)', fontSize: '14px', fontWeight: 500 }}
        >
          <RefreshCw size={14} aria-hidden />
          {action.label}
        </button>
      )}
    </div>
  )
}

export function FeedErrorState() {
  const { retryFeeds } = useAppContext()
  const online = useOnline()
  return (
    <StateMessage
      alert
      icon={online ? <AlertTriangle size={40} strokeWidth={1.5} /> : <WifiOff size={40} strokeWidth={1.5} />}
      title={online ? 'The stories did not load' : 'You are offline'}
      action={{ label: 'Try again', onClick: retryFeeds }}
    >
      {online
        ? 'Something went wrong fetching today\u2019s stories. Your saved stories are still available.'
        : 'Connect to the internet, then try again. Your saved stories are still available.'}
    </StateMessage>
  )
}

export function FeedSkeleton() {
  return (
    <div className="mx-auto max-w-7xl p-4 md:p-6 lg:p-8" aria-busy="true" aria-label="Loading stories">
      <div className="grid grid-cols-1 gap-[var(--grid-gap,1.25rem)] md:grid-cols-2">
        <SkeletonCard variant="hero" />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  )
}

/** Wraps a feed-driven page: skeleton while loading, error with retry, empty message, else the page. */
export function FeedGate({ children }: { children: ReactNode }) {
  const { feeds, loading, feedsError } = useAppContext()
  if (!feeds) return loading ? <FeedSkeleton /> : feedsError ? <FeedErrorState /> : <FeedSkeleton />
  const total = Object.values(feeds.sections).reduce((n, list) => n + (list?.length ?? 0), 0)
  if (total === 0) {
    return <StateMessage icon={<AlertTriangle size={40} strokeWidth={1.5} />} title="No stories yet">
      The next refresh will fill the paper. Check back shortly.
    </StateMessage>
  }
  return <>{children}</>
}
