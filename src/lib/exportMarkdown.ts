import type { BookmarkMeta } from '../hooks/useBookmarks'
import { CATEGORIES } from './categories'

// Saved stories → one Markdown file the reader can drop into a read-later vault. Built entirely
// in the browser from what is already saved on this device; nothing is uploaded and no login is
// involved. Pure, so it is unit-tested.

const esc = (t: string) => t.replace(/[\[\]\\]/g, m => `\\${m}`).replace(/\s+/g, ' ').trim()

export function savedToMarkdown(items: BookmarkMeta[], now = new Date()): string {
  const day = now.toISOString().slice(0, 10)
  const lines = [`# Daily Brief — saved stories`, '', `Exported ${day} · ${items.length} ${items.length === 1 ? 'story' : 'stories'}`, '']
  const sorted = [...items].sort((a, b) => b.savedAt.localeCompare(a.savedAt))
  for (const bm of sorted) {
    const section = CATEGORIES[bm.category]?.label ?? bm.category
    lines.push(`- [${esc(bm.headline)}](${bm.url.replace(/\)/g, '%29')}) — ${esc(bm.source)} · ${section} · saved ${bm.savedAt.slice(0, 10)}`)
  }
  return lines.join('\n') + '\n'
}

export const exportFilename = (now = new Date()) => `daily-brief-saved-${now.toISOString().slice(0, 10)}.md`

/** Hand the file to the browser as a download. */
export function downloadMarkdown(items: BookmarkMeta[]) {
  const blob = new Blob([savedToMarkdown(items)], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = exportFilename()
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
