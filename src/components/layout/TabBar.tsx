import { NavLink } from 'react-router-dom'
import { Home, LayoutGrid, Sparkles, Bookmark, FileText } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { clsx } from 'clsx'
import { motion } from 'motion/react'
import { useAppContext } from '../../contexts/AppContext'
import { useSectionsHref } from '../../lib/remember'

type TabDef =
  | { label: string; icon: LucideIcon; to: string; action?: never }
  | { label: string; icon: LucideIcon; to?: never; action: () => void }

export function TabBar() {
  const { rankedById } = useAppContext()
  // A quiet dot on "For you" when there is something new since your last visit.
  const hasNew = [...rankedById.values()].some(r => r.isNew)
  // Sections opens the section you last read (Legal the first time).
  const sectionsHref = useSectionsHref()
  const TABS: TabDef[] = [
    { label: 'Front',    icon: Home,        to: '/' },
    { label: 'Sections', icon: LayoutGrid,  to: sectionsHref },
    { label: 'For you',  icon: Sparkles,    to: '/for-you' },
    { label: 'Saved',    icon: Bookmark,    to: '/saved' },
    { label: 'Papers',   icon: FileText,    to: '/papers' },
  ]

  const itemBase = clsx(
    'relative',
    'flex flex-1 flex-col items-center justify-center gap-1 py-2',
    'min-h-[44px] min-w-[44px] transition-colors',
  )

  return (
    <nav
      className="short-landscape-hide fixed bottom-0 left-0 right-0 z-40 bg-canvas border-t border-rule print:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Primary navigation"
    >
      <div className="flex">
        {TABS.map(tab => {
          const Icon = tab.icon
          if (tab.action) {
            return (
              <button
                key={tab.label}
                type="button"
                onClick={tab.action}
                aria-label={tab.label}
                className={clsx(itemBase, 'text-ink-3 hover:text-ink')}
                style={{ fontFamily: 'var(--font-sans)', fontSize: '12px', fontWeight: 500 }}
              >
                <motion.div
                  className="flex flex-col items-center gap-1"
                  whileTap={{ scale: 0.85, transition: { type: 'spring', stiffness: 500, damping: 30 } }}
                >
                  <Icon size={22} />
                  <span>{tab.label}</span>
                </motion.div>
              </button>
            )
          }
          return (
            <NavLink
              key={tab.label}
              to={tab.to!}
              end={tab.to === '/'}
              aria-label={tab.label}
              className={({ isActive }) => clsx(
                itemBase,
                isActive ? 'text-accent' : 'text-ink-3 hover:text-ink',
              )}
              style={{ fontFamily: 'var(--font-sans)', fontSize: '12px', fontWeight: 500 }}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="tabbar-active"
                      className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-accent"
                      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                    />
                  )}
                  <motion.div
                    className="flex flex-col items-center gap-1"
                    whileTap={{ scale: 0.85, transition: { type: 'spring', stiffness: 500, damping: 30 } }}
                  >
                    <span className="relative">
                      <Icon size={22} />
                      {tab.to === '/for-you' && hasNew && (
                        <span aria-label="new stories" className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full" style={{ background: 'var(--accent)' }} />
                      )}
                    </span>
                    <span>{tab.label}</span>
                  </motion.div>
                </>
              )}
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
