// Small "remember my last choice" helpers, so everyday trips take fewer taps.
// Per device, in localStorage; every read falls back to the old default when
// storage is empty, blocked or holds something unexpected.
//
//   daily-brief:last-section   the section you last read: the Sections tab opens it
//   daily-brief:edition-view   For you → "Your edition": the length you last picked

import { useSyncExternalStore } from 'react'
import { CATEGORY_KEYS, type CategoryKey } from './types'

export const LAST_SECTION_KEY = 'daily-brief:last-section'
export const EDITION_VIEW_KEY = 'daily-brief:edition-view'
const DEFAULT_SECTION: CategoryKey = 'legal'

type Store = Pick<Storage, 'getItem' | 'setItem'>
function store(): Store | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

/** The section in a path like `/sections/business`, or null. */
export function sectionFromPath(path: string): CategoryKey | null {
  const m = /^\/sections\/([^/?#]+)/.exec(path)
  return m && (CATEGORY_KEYS as readonly string[]).includes(m[1]) ? m[1] as CategoryKey : null
}

export function readLastSection(s: Store | null = store()): CategoryKey {
  try {
    const v = s?.getItem(LAST_SECTION_KEY) ?? ''
    return (CATEGORY_KEYS as readonly string[]).includes(v) ? v as CategoryKey : DEFAULT_SECTION
  } catch { return DEFAULT_SECTION }
}

const listeners = new Set<() => void>()
/** Remembers the section when `path` is a section page; anything else is ignored. */
export function rememberSectionPath(path: string, s: Store | null = store()) {
  const sec = sectionFromPath(path)
  if (!sec || !s) return
  try {
    if (s.getItem(LAST_SECTION_KEY) === sec) return
    s.setItem(LAST_SECTION_KEY, sec)
  } catch { return }
  listeners.forEach(f => f())
}

/** Where the Sections tab goes: the section you last read (Legal the first time). */
export function useSectionsHref(): string {
  const sec = useSyncExternalStore(
    cb => { listeners.add(cb); return () => { listeners.delete(cb) } },
    () => readLastSection(),
    () => DEFAULT_SECTION,
  )
  return `/sections/${sec}`
}

export type EditionView = 'picks' | 5 | 10 | 20
export function readEditionView(s: Store | null = store()): EditionView {
  try {
    const v = s?.getItem(EDITION_VIEW_KEY)
    return v === '5' ? 5 : v === '10' ? 10 : v === '20' ? 20 : 'picks'
  } catch { return 'picks' }
}
export function writeEditionView(v: EditionView, s: Store | null = store()) {
  try { s?.setItem(EDITION_VIEW_KEY, String(v)) } catch { /* this visit only */ }
}
