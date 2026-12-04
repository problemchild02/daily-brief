import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sectionFromPath, readLastSection, rememberSectionPath, readEditionView, writeEditionView, LAST_SECTION_KEY } from '../src/lib/remember'
import { storyKeyAction } from '../src/lib/storyKeys'

function mem() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, m }
}

test('section paths are recognised; anything else is not', () => {
  assert.equal(sectionFromPath('/sections/business'), 'business')
  assert.equal(sectionFromPath('/sections/opinion?x=1'), 'opinion')
  assert.equal(sectionFromPath('/sections/nope'), null)
  assert.equal(sectionFromPath('/for-you'), null)
  assert.equal(sectionFromPath('/'), null)
})

test('Sections tab: Legal until a section is read, then the last one read', () => {
  const s = mem()
  assert.equal(readLastSection(s), 'legal')
  rememberSectionPath('/sections/tech', s)
  assert.equal(readLastSection(s), 'tech')
  rememberSectionPath('/saved', s)          // other pages leave it alone
  assert.equal(readLastSection(s), 'tech')
  s.setItem(LAST_SECTION_KEY, 'garbage')     // bad stored value falls back
  assert.equal(readLastSection(s), 'legal')
  assert.equal(readLastSection(null), 'legal')
})

test('storage that throws never breaks the page', () => {
  const bad = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } }
  assert.equal(readLastSection(bad), 'legal')
  assert.doesNotThrow(() => rememberSectionPath('/sections/tech', bad))
  assert.equal(readEditionView(bad), 'picks')
  assert.doesNotThrow(() => writeEditionView(10, bad))
})

test('For you edition length is remembered', () => {
  const s = mem()
  assert.equal(readEditionView(s), 'picks')
  writeEditionView(10, s); assert.equal(readEditionView(s), 10)
  writeEditionView(20, s); assert.equal(readEditionView(s), 20)
  writeEditionView('picks', s); assert.equal(readEditionView(s), 'picks')
})

test('S and O act only when not typing and without modifiers', () => {
  assert.equal(storyKeyAction({ key: 's' }), 'save')
  assert.equal(storyKeyAction({ key: 'S' }), 'save')
  assert.equal(storyKeyAction({ key: 'o' }), 'open')
  assert.equal(storyKeyAction({ key: 'x' }), null)
  assert.equal(storyKeyAction({ key: 's', ctrlKey: true }), null)
  assert.equal(storyKeyAction({ key: 's', metaKey: true }), null)
  assert.equal(storyKeyAction({ key: 's', target: { tagName: 'TEXTAREA' } as unknown as EventTarget }), null)
  assert.equal(storyKeyAction({ key: 'o', target: { tagName: 'DIV', isContentEditable: true } as unknown as EventTarget }), null)
  assert.equal(storyKeyAction({ key: 's', target: { tagName: 'BUTTON' } as unknown as EventTarget }), 'save')
})
