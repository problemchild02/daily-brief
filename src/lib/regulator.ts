import type { Story } from './types'

// The calm filter on Legal & Regulatory: a handful of chips instead of a longer, noisier list.
// Pure and token-free, so it is unit-tested (tests-ts/regulator.test.ts) and shared by any view.

export type ChipId = 'all' | 'official' | 'dpdp-ai' | 'tax' | 'corporate' | 'consumer' | 'courts'

interface Chip { id: ChipId; label: string; test?: (s: Pick<Story, 'headline' | 'summary' | 'tags' | 'source'>) => boolean }

const hay = (s: Pick<Story, 'headline' | 'summary' | 'tags'>) => `${s.headline} ${s.summary ?? ''} ${(s.tags ?? []).join(' ')}`
const has = (s: Pick<Story, 'tags'>, tag: string) => (s.tags ?? []).some(t => t.toLowerCase() === tag)

export const CHIPS: Chip[] = [
  { id: 'all', label: 'All' },
  // Straight from the regulator's own feed (RBI, SEBI), tagged "official" by fetch_stories.py.
  { id: 'official', label: 'Official', test: s => has(s, 'official') },
  { id: 'dpdp-ai', label: 'DPDP & AI',
    test: s => /\b(dpdp|dpbi|meity|data protection|privacy|cert-in|cyber ?security|ai governance|ai regulation|synthetic media|deepfakes?|it rules|artificial intelligence)\b/i.test(hay(s)) },
  { id: 'tax', label: 'Tax & GST',
    test: s => /\b(gst|cbic|cbdt|income[- ]tax|itat|cestat|tds|customs duty|transfer pricing)\b/i.test(hay(s)) },
  { id: 'corporate', label: 'Corporate',
    test: s => has(s, 'mca') || has(s, 'indiacorplaw') || /\b(companies act|ministry of corporate affairs|mca|insolvency|ibc|ibbi|nclt|nclat|merger|acquisition|m&a|competition commission|cci|takeover)\b/i.test(hay(s)) },
  { id: 'consumer', label: 'Consumer',
    test: s => /\b(consumer|ccpa|ncdrc|dark patterns?|misleading ad\w*|legal metrology)\b/i.test(hay(s)) },
  { id: 'courts', label: 'Courts',
    test: s => /\b(supreme court|high court|tribunal|bench|nclat|nclt|itat|ncdrc)\b/i.test(hay(s)) || has(s, 'courts') },
]

export function matchesChip(story: Story, id: ChipId): boolean {
  const chip = CHIPS.find(c => c.id === id)
  return !chip?.test || chip.test(story)
}

export function filterByChip(stories: Story[], id: ChipId): Story[] {
  return id === 'all' ? stories : stories.filter(s => matchesChip(s, id))
}

/** Chips worth showing: "All" plus any chip that would show at least one story today. */
export function availableChips(stories: Story[]): Chip[] {
  return CHIPS.filter(c => c.id === 'all' || stories.some(s => matchesChip(s, c.id)))
}
