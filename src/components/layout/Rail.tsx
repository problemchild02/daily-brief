import { NavLink } from 'react-router-dom'
import { Home, LayoutGrid, Sparkles, Bookmark, FileText, Search, Settings } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { clsx } from 'clsx'
import { useAppContext } from '../../contexts/AppContext'
import { useSectionsHref } from '../../lib/remember'

// Medium-width navigation (600-839px, e.g. iPad portrait): a slim 64px rail on the
// left instead of the phone's bottom tab bar or the 240px sidebar. Same destinations
// as TabBar, plus Search and Settings (which the tab bar leaves to the header).
const itemClass = (active: boolean) => clsx(
  'flex min-h-[56px] w-full flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 transition-colors',
  active ? 'bg-accent/10 text-accent' : 'text-ink-3 hover:bg-surface-2 hover:text-ink',
)
const LABEL = { fontFamily: 'var(--font-sans)', fontSize: '12px', fontWeight: 500, lineHeight: 1.1 } as const

const LINKS: { label: string; icon: LucideIcon; to: string; end?: boolean }[] = [
  { label: 'Front',    icon: Home,       to: '/', end: true },
  { label: 'Sections', icon: LayoutGrid, to: '/sections/legal' },
  { label: 'For you',  icon: Sparkles,   to: '/for-you' },
  { label: 'Saved',    icon: Bookmark,   to: '/saved' },
  { label: 'Papers',   icon: FileText,   to: '/papers' },
]

export function Rail() {
  const { onPaletteOpen, onSettingsOpen } = useAppContext()
  // Sections opens the section you last read (Legal the first time).
  const sectionsHref = useSectionsHref()
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 top-0 z-30 flex w-16 flex-col border-r border-rule bg-canvas print:hidden"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        width: 'calc(4rem + env(safe-area-inset-left))',
        paddingLeft: 'env(safe-area-inset-left)',
      }}
    >
      <div className="flex flex-1 flex-col gap-1 overflow-y-auto px-1 py-2">
        {LINKS.map(({ label, icon: Icon, to, end }) => (
          <NavLink key={label} to={label === 'Sections' ? sectionsHref : to} end={end} aria-label={label}
            className={({ isActive }) => itemClass(isActive)}>
            <Icon size={20} aria-hidden />
            <span style={LABEL}>{label}</span>
          </NavLink>
        ))}
      </div>
      <div className="flex flex-col gap-1 border-t border-rule px-1 py-2">
        <button type="button" onClick={onPaletteOpen} aria-label="Search" className={itemClass(false)}>
          <Search size={20} aria-hidden /><span style={LABEL}>Search</span>
        </button>
        <button type="button" onClick={onSettingsOpen} aria-label="Settings" className={itemClass(false)}>
          <Settings size={20} aria-hidden /><span style={LABEL}>Settings</span>
        </button>
      </div>
    </nav>
  )
}
