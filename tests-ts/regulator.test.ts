import test from 'node:test'
import assert from 'node:assert/strict'
import { availableChips, filterByChip, matchesChip } from '../src/lib/regulator'
import { exportFilename, savedToMarkdown } from '../src/lib/exportMarkdown'
import type { Story } from '../src/lib/types'
import type { BookmarkMeta } from '../src/hooks/useBookmarks'

const story = (headline: string, over: Partial<Story> = {}): Story => ({
  id: headline, section: 'legal', headline, hook: '', summary: '', source: 'Test', sourceUrl: `https://e.com/${headline.length}`,
  dateLabel: '', publishedAt: '2026-12-27T00:00:00Z', wordCount: 0, tags: [], priority: 'medium', ...over,
})

test('chips: each chip claims the stories it should', () => {
  assert.ok(matchesChip(story('RBI directions', { tags: ['RBI', 'official'] }), 'official'))
  assert.ok(!matchesChip(story('Bar Council elects chair'), 'official'))
  assert.ok(matchesChip(story('MeitY notifies DPDP rules'), 'dpdp-ai'))
  assert.ok(matchesChip(story('Govt drafts deepfake labelling norms'), 'dpdp-ai'))
  assert.ok(matchesChip(story('CBIC extends GST return deadline'), 'tax'))
  assert.ok(matchesChip(story('NCLT admits insolvency plea'), 'corporate'))
  assert.ok(matchesChip(story('CCPA fines app over dark patterns'), 'consumer'))
  assert.ok(matchesChip(story('Supreme Court stays order'), 'courts'))
  assert.ok(!matchesChip(story('Supreme Court stays order'), 'tax'))
})

test('chips: All keeps everything, a chip narrows, empty chips are hidden', () => {
  const list = [story('SEBI circular', { tags: ['official'] }), story('Supreme Court stays order'), story('GST council meets')]
  assert.equal(filterByChip(list, 'all').length, 3)
  assert.deepEqual(filterByChip(list, 'tax').map(s => s.headline), ['GST council meets'])
  assert.deepEqual(availableChips(list).map(c => c.id), ['all', 'official', 'tax', 'courts'])
})

const bm = (over: Partial<BookmarkMeta> = {}): BookmarkMeta => ({
  urlHash: 'h', url: 'https://e.com/a', headline: 'SEBI [new] rules', source: 'SEBI', category: 'legal', savedAt: '2026-12-26T10:00:00Z', ...over,
})

test('export: a Markdown list with escaped brackets, newest first, safe links', () => {
  const md = savedToMarkdown([bm(), bm({ headline: 'Newer story', url: 'https://e.com/b(1)', savedAt: '2026-12-27T08:00:00Z' })], new Date('2026-12-27T09:00:00Z'))
  const lines = md.trim().split('\n')
  assert.equal(lines[0], '# Daily Brief — saved stories')
  assert.equal(lines[2], 'Exported 2026-12-27 · 2 stories')
  assert.ok(lines[4].startsWith('- [Newer story](https://e.com/b(1%29)'))
  assert.ok(lines[5].includes('[SEBI \\[new\\] rules](https://e.com/a)'))
  assert.ok(lines[5].includes('Legal & Regulatory'))
  assert.equal(exportFilename(new Date('2026-12-27T09:00:00Z')), 'daily-brief-saved-2026-12-27.md')
})

test('export: nothing saved still produces a valid file', () => {
  assert.ok(savedToMarkdown([], new Date('2026-12-27T09:00:00Z')).includes('0 stories'))
})
