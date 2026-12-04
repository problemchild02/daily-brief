// One-key actions while a story is open (laptop, or an iPad with a keyboard):
//   S  save it / remove it from Saved      O  open the full story at the source
// They never fire while you are typing (the note box) or with Ctrl, Alt or ⌘ held.

export type StoryKeyAction = 'save' | 'open' | null

interface KeyLike {
  key: string
  ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean
  target?: EventTarget | null
}

function isTyping(t: EventTarget | null | undefined): boolean {
  const el = t as { tagName?: string; isContentEditable?: boolean } | null | undefined
  if (!el) return false
  const tag = (el.tagName || '').toUpperCase()
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true
}

export function storyKeyAction(e: KeyLike): StoryKeyAction {
  if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return null
  const k = e.key.toLowerCase()
  return k === 's' ? 'save' : k === 'o' ? 'open' : null
}

export function openSource(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer')
}
