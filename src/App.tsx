import { useEffect, useMemo, useState, useCallback } from 'react'
import { Routes, Route, useNavigate, useLocation, Link } from 'react-router-dom'
import { MotionConfig, AnimatePresence, motion } from 'motion/react'
import { Masthead } from './components/layout/Masthead'
import { Sidebar } from './components/layout/Sidebar'
import { useImmersive } from './hooks/useImmersive'
import { markOpened, useRankEpoch, useRankProfile } from './hooks/useProfile'
import { rankSections } from './lib/ranking'
import { ForYouPage } from './pages/ForYouPage'
import { TabBar } from './components/layout/TabBar'
import { Rail } from './components/layout/Rail'
import { FeedGate, OfflineBanner } from './components/layout/FeedStates'
import { SettingsSheet } from './components/layout/SettingsSheet'
import { ArticleSheet } from './components/cards/ArticleSheet'
import { PaperEdition } from './components/paper/PaperEdition'
import { StoryReader } from './components/paper/StoryReader'
import { CommandPalette } from './components/search/CommandPalette'
import { WeatherStrip } from './components/strips/WeatherStrip'
import { MarketsTicker } from './components/strips/MarketsTicker'
import { FrontPage } from './pages/FrontPage'
import { SectionPage } from './pages/SectionPage'
import { SavedPage } from './pages/SavedPage'
import { PapersPage } from './pages/PapersPage'
import { AppContext } from './contexts/AppContext'
import { useDensity } from './hooks/useDensity'
import { useBookmarks } from './hooks/useBookmarks'
import { useIsDesktop, useIsMedium, useMediaQuery } from './hooks/useMediaQuery'
import { usePaperMode, usePreferences, usePrefersReducedMotion } from './hooks/usePreferences'
import { ViewModeSwitch } from './components/paper/ViewModeSwitch'
import { CATEGORIES } from './lib/categories'
import { rememberSectionPath } from './lib/remember'
import { CATEGORY_KEYS } from './lib/types'
import type { FeedsPayload, MetaJson, BriefingJson, Story, ThreadsMap } from './lib/types'
import type { BookmarkMeta } from './hooks/useBookmarks'

const BASE = import.meta.env.BASE_URL

// Aux-rail widget — condensed Today's Brief recap. The hero briefing scrolls out of
// view immediately once you're reading a section, but on laptop the rail is always
// visible, so this keeps the day's 5 headlines one glance away without re-fetching
// anything (same `briefing` data the hero card already has).
function BriefRail({ briefing }: { briefing: BriefingJson | null }) {
  if (!briefing || briefing.bullets.length === 0) return null
  return (
    <div className="pt-6 first:pt-0">
      <p className="type-kicker mb-3 text-ink-3">Today's Brief</p>
      <ol className="space-y-3">
        {briefing.bullets.map((bullet, i) => (
          <li key={i} className="grid grid-cols-[1.25rem_1fr] items-baseline gap-x-1">
            <span
              aria-hidden
              className="font-display text-[15px] font-semibold tabular-nums"
              style={{ color: 'var(--accent)' }}
            >
              {i + 1}
            </span>
            <a
              href={bullet.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-reading text-[13px] leading-snug text-ink-2 hover:text-ink transition-colors"
            >
              {bullet.text}
            </a>
          </li>
        ))}
      </ol>
    </div>
  )
}

// Aux-rail widget — most recent saved stories, so bookmarking something feels like
// it actually goes somewhere useful instead of vanishing into a page you have to
// navigate to. Hidden entirely when there's nothing saved yet (an empty-state box
// here would just be more of the dead space this rail already had too much of).
function SavedRail({ bookmarksList }: { bookmarksList: BookmarkMeta[] }) {
  if (bookmarksList.length === 0) return null
  const recent = bookmarksList.slice(0, 5)
  return (
    <div className="pt-6 first:pt-0">
      <div className="mb-3 flex items-center justify-between">
        <p className="type-kicker text-ink-3">Saved</p>
        <Link
          to="/saved"
          className="font-mono text-xs text-ink-3 hover:text-accent transition-colors"
        >
          View all →
        </Link>
      </div>
      <ul className="space-y-3">
        {recent.map(b => {
          const cat = CATEGORIES[b.category]
          return (
            <li key={b.urlHash} className="flex items-start gap-2">
              <span
                aria-hidden
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: cat ? `var(${cat.colorVar})` : 'var(--ink-3)' }}
              />
              <a
                href={b.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-reading text-[13px] leading-snug text-ink-2 hover:text-ink transition-colors"
              >
                {b.headline}
              </a>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function readSidebarCollapsed(): boolean {
  try { return localStorage.getItem('daily-brief:sidebar-collapsed') === 'true' } catch { return false }
}

function SearchRedirect({ onOpen }: { onOpen: () => void }) {
  const navigate = useNavigate()
  useEffect(() => { onOpen(); navigate('/', { replace: true }) }, [])
  return null
}

function SettingsRedirect({ onOpen }: { onOpen: () => void }) {
  const navigate = useNavigate()
  useEffect(() => { onOpen(); navigate('/', { replace: true }) }, [])
  return null
}

export default function App() {
  const [meta,     setMeta]     = useState<MetaJson | null>(null)
  const [feeds,    setFeeds]    = useState<FeedsPayload | null>(null)
  const [briefing, setBriefing] = useState<BriefingJson | null>(null)
  const [threads,  setThreads]  = useState<ThreadsMap>({})
  const [loading,  setLoading]  = useState(true)
  const [feedsError, setFeedsError] = useState(false)
  const [fetchKey, setFetchKey] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [openStory, setOpenStory] = useState<Story | null>(null)
  const [paletteOpen,  setPaletteOpen]  = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed)

  const { density } = useDensity()
  const { toggle: toggleBookmark, isBookmarked, bookmarksList } = useBookmarks()
  const isDesktop = useIsDesktop()
  const isMedium = useIsMedium()
  // Laptop breakpoint (≥1024px, matches Tailwind's `lg:`) — at this width the
  // markets/weather strip moves out of the top bar and into a permanent aux rail
  // instead. Gated in JS (not just CSS) so the strip and rail never both mount at
  // once, which would otherwise double the useMarkets/useWeather data fetches.
  const isLaptop = useMediaQuery('(min-width: 1024px)')
  const location = useLocation()
  // The section being read (also while turning pages) becomes where the Sections tab goes.
  useEffect(() => { rememberSectionPath(location.pathname) }, [location.pathname])

  // ── Data loading ──────────────────────────────────────────────────────────
  useEffect(() => {
    fetch(`${BASE}src/data/meta.json`)
      .then(r => r.ok ? r.json() : null)
      .then((d: MetaJson | null) => { if (d) setMeta(d) })
      .catch(() => {})
  }, [])

  useEffect(() => {
    fetch(`${BASE}src/data/briefing.json`)
      .then(r => r.ok ? r.json() : null)
      .then((d: BriefingJson | null) => { if (d) setBriefing(d) })
      .catch(() => {})
  }, [])

  useEffect(() => {
    fetch(`${BASE}src/data/threads.json`)
      .then(r => r.ok ? r.json() : null)
      .then((d: { threads?: ThreadsMap } | null) => { if (d?.threads) setThreads(d.threads) })
      .catch(() => {})
  }, [])

  useEffect(() => {
    setFeedsError(false)
    fetch(`${BASE}stories.json`)
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((d: FeedsPayload) => { setFeeds(d); setFeedsError(false) })
      .catch(() => setFeedsError(true))
      .finally(() => setLoading(false))
  }, [fetchKey])

  // ── Global keyboard shortcuts ─────────────────────────────────────────────
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        (e.key === 'k' && (e.metaKey || e.ctrlKey)) ||
        (e.key === '/' &&
          !(e.target instanceof HTMLInputElement) &&
          !(e.target instanceof HTMLTextAreaElement))
      ) {
        e.preventDefault()
        setPaletteOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const closeStory = useCallback(() => setOpenStory(null), [])

  const retryFeeds = useCallback(() => {
    setLoading(true)
    setFeedsError(false)
    setFetchKey(k => k + 1)
  }, [])

  const onSidebarToggle = useCallback(() => {
    setSidebarCollapsed(prev => {
      const next = !prev
      try { localStorage.setItem('daily-brief:sidebar-collapsed', String(next)) } catch {}
      return next
    })
  }, [])


  // Paper edition: the front page and section pages become a flip-book, and a
  // tapped story opens in the page-turning reader. Off (or reduced motion) falls
  // back to the scrolling layout and the story sheet.
  const paperMode = usePaperMode()
  const prefs = usePreferences()
  const reducedMotion = usePrefersReducedMotion()
  // The paper is ranked once, from what you had read when you opened it (and again
  // only if you change the ranking settings or reset what it has learned), so stories
  // don't move while you read.
  const rankProfile = useRankProfile()
  const rankEpoch = useRankEpoch()
  const ranking = useMemo(() => {
    if (!feeds) return null
    return rankSections(feeds.sections, {
      now: Date.now(), profile: rankProfile, lens: prefs.lens, since: rankProfile.sessionSince,
      threads, personalise: prefs.personalise,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feeds, threads, prefs.personalise, prefs.lens, rankEpoch])
  const rankedFeeds = useMemo<FeedsPayload | null>(
    () => (feeds && ranking ? { ...feeds, sections: ranking.sections } : feeds), [feeds, ranking])
  const rankedById = useMemo(() => ranking?.byId ?? new Map(), [ranking])
  const allStories = rankedFeeds
    ? CATEGORY_KEYS.flatMap(k => rankedFeeds.sections[k] ?? [])
    : []
  const openAndRemember = useCallback((story: Story) => { markOpened(story); setOpenStory(story) }, [])

  const isMainRoute = location.pathname === '/' || location.pathname.startsWith('/sections/')
  const isPaperRoute = paperMode && isMainRoute
  const immersive = useImmersive() && isPaperRoute   // chrome-free full-screen reading
  // The reader flips through the whole paper in edition order, same as the pages.
  const editionStories = rankedFeeds
    ? [...CATEGORY_KEYS]
        .sort((a, b) => CATEGORIES[a].order - CATEGORIES[b].order)
        .flatMap(k => rankedFeeds.sections[k] ?? [])
    : []

  return (
    <MotionConfig reducedMotion="user">
    <AppContext.Provider value={{
      feeds: rankedFeeds, meta, briefing, loading, feedsError, retryFeeds, density,
      bookmarksList, isBookmarked, toggleBookmark,
      onSettingsOpen: () => setSettingsOpen(true),
      onPaletteOpen:  () => setPaletteOpen(true),
      sidebarCollapsed,
      onSidebarToggle,
      onStoryOpen: openAndRemember,
      threads,
      rankedById,
    }}>
      <div className={isPaperRoute ? 'h-[100dvh] overflow-hidden bg-canvas text-ink font-sans' : 'min-h-screen bg-canvas text-ink font-sans'}>
        {isDesktop && !immersive && <Sidebar />}
        {isMedium && !immersive && <Rail />}

        <div className={[
          'flex flex-col transition-[margin-left] duration-300',
          isPaperRoute ? 'h-[100dvh]' : 'min-h-screen',
          isDesktop ? (sidebarCollapsed || immersive ? 'ml-0' : 'ml-[240px]')
            : isMedium ? (immersive ? 'ml-0' : 'ml-16')
            : (immersive ? 'pb-0' : 'pb-20 short-landscape-pad'),
        ].join(' ')}>

          {/* Masthead hidden in print. `contents` (not a plain block wrapper) is
              deliberate: a plain div here has no explicit height, so it's exactly as
              tall as the Masthead itself — which gives the header's sticky positioning
              zero extra room in its own containing block, and it scrolls away instead
              of sticking (confirmed: header.top was tracking -scrollY exactly, i.e.
              behaving as position:static). `contents` removes this wrapper from the
              layout tree entirely — Masthead renders as if it were a direct child of
              the flex column below, sticking correctly against the whole page's
              scroll — while still being a real DOM node `print:hidden` can target. */}
          {!immersive && <div className="contents print:hidden">
            <Masthead
              meta={meta}
              onSettingsOpen={() => setSettingsOpen(true)}
              onSearchOpen={() => setPaletteOpen(true)}
              onSidebarToggle={isDesktop ? onSidebarToggle : undefined}
              forceCompact={isPaperRoute}
            />
          </div>}

          {!immersive && <OfflineBanner />}

          {/* Info strip — mobile/tablet only; hidden in print. Below 1024px the
              markets/weather strip scrolls horizontally instead of stacking
              vertically and pushing the news down the fold. */}
          {!isLaptop && !isPaperRoute && (
            <div className="border-b border-rule bg-canvas/80 print:hidden">
              <div className="mx-auto max-w-7xl px-4 md:px-6">
                <div className="info-strip flex items-center gap-4 overflow-x-auto whitespace-nowrap py-2.5 [-webkit-overflow-scrolling:touch]">
                  <WeatherStrip className="shrink-0 !flex-nowrap md:pr-5 md:border-r md:border-rule" />
                  <MarketsTicker className="shrink-0 !flex-nowrap md:pl-1" />
                </div>
              </div>
            </div>
          )}

          <div className={isPaperRoute ? 'flex-1 flex min-h-0' : 'flex-1 flex'}>
            <main id="main-content" className={isPaperRoute ? 'flex-1 min-w-0 min-h-0' : 'flex-1 min-w-0'}>
              {/* The Flip | Scroll switch, so the scrolling layout always has a
                  visible way back to the paper (the paper's own toolbar carries
                  the same switch). */}
              {isMainRoute && !paperMode && (
                <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 pt-3 md:px-6 print:hidden">
                  <p className="min-w-0 font-mono text-xs leading-snug text-ink-3">
                    {prefs.pageEffects === null && reducedMotion
                      ? 'Your phone asks for reduced motion, so pages scroll. Tap Flip to turn them like a paper.'
                      : ''}
                  </p>
                  <ViewModeSwitch />
                </div>
              )}
              {/* Route changes get a soft fade+rise instead of an abrupt swap — the
                  explicit `location` pin on Routes keeps rendering the outgoing page
                  during the exit animation, which is what AnimatePresence needs to
                  animate a route transition instead of just the entrance. */}
              <AnimatePresence mode="wait">
                <motion.div
                  // One key for every paper page, so moving between the front page
                  // and a section turns pages in the same book instead of
                  // remounting it.
                  key={isPaperRoute ? 'paper' : location.pathname}
                  className={isPaperRoute ? 'h-full' : undefined}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  <Routes location={location}>
                    <Route path="/"                   element={paperMode ? <FeedGate><PaperEdition /></FeedGate> : <FrontPage />} />
                    <Route path="/sections/:category" element={paperMode ? <FeedGate><PaperEdition /></FeedGate> : <SectionPage />} />
                    <Route path="/for-you"            element={<ForYouPage />} />
                    <Route path="/saved"              element={<SavedPage />} />
                    <Route path="/papers"             element={<PapersPage />} />
                    <Route path="/search"             element={<SearchRedirect   onOpen={() => setPaletteOpen(true)} />} />
                    <Route path="/settings"           element={<SettingsRedirect onOpen={() => setSettingsOpen(true)} />} />
                    <Route path="*"                   element={<FrontPage />} />
                  </Routes>
                </motion.div>
              </AnimatePresence>
            </main>

            {/* Laptop-only aux rail — third "column" of the broadsheet layout
                (nav rail | main feed | aux rail), sticky below the masthead.
                Today's Brief + Saved lead (the personalized, highest-value content —
                the hero briefing scrolls out of view the moment you start reading a
                section, so this keeps it one glance away instead of leaving a rail
                that's mostly empty space below two lightweight widgets). Both hide
                themselves when there's nothing to show; divide-y only draws a rule
                between whichever widgets actually rendered, never before the first. */}
            {isLaptop && !isPaperRoute && (
              <aside
                aria-label="Today's brief, saved stories, weather and markets"
                className="w-[260px] shrink-0 border-l border-rule px-6 py-8 self-start sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto print:hidden"
              >
                <div className="flex flex-col divide-y divide-rule">
                  <BriefRail briefing={briefing} />
                  <SavedRail bookmarksList={bookmarksList} />
                  <div className="pt-6 first:pt-0 empty:hidden">
                    <WeatherStrip heading="Weather" />
                  </div>
                  <div className="pt-6 first:pt-0">
                    <p className="type-kicker mb-3 text-ink-3">Markets</p>
                    <MarketsTicker />
                  </div>
                </div>
              </aside>
            )}
          </div>
        </div>

        {!isDesktop && !isMedium && !immersive && <TabBar />}

        <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          stories={allStories}
          onSettingsOpen={() => setSettingsOpen(true)}
        />
        {paperMode ? (
          <AnimatePresence>
            {openStory && (
              <StoryReader
                key="reader"
                stories={editionStories.some(s => s.id === openStory.id) ? editionStories : [openStory]}
                story={openStory}
                onClose={closeStory}
              />
            )}
          </AnimatePresence>
        ) : (
          <ArticleSheet
            story={openStory}
            onClose={closeStory}
            isBookmarked={openStory ? isBookmarked(openStory.sourceUrl) : false}
            onBookmark={openStory ? () => toggleBookmark(openStory) : undefined}
          />
        )}
      </div>
    </AppContext.Provider>
    </MotionConfig>
  )
}
