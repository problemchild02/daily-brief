import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Mic } from 'lucide-react'

/*
 * "Speak instead of typing" for any text box.
 *
 * Uses the browser's Web Speech API (Chrome, Edge, Safari, Brave on Android).
 * Where it isn't available (e.g. Firefox) the button renders nothing, so the
 * box looks exactly as it did before.
 *
 * The words are written into the box the same way typing would: the native
 * value setter plus a bubbling `input` event, so the box's own React
 * onChange (and anything bound to it — autosave, filtering) runs unchanged.
 * Text is only ever set via `.value`, never as HTML.
 */

// Minimal typings — TypeScript's DOM lib doesn't ship SpeechRecognition.
interface SpeechAlternative { transcript: string }
interface SpeechResult { readonly length: number; readonly isFinal: boolean; [i: number]: SpeechAlternative }
interface SpeechResultList { readonly length: number; [i: number]: SpeechResult }
interface SpeechEvent { results: SpeechResultList }
interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((e: SpeechEvent) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionCtor = new () => Recognition

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

type TextBox = HTMLInputElement | HTMLTextAreaElement

/** Set a (possibly React-controlled) box's value and announce it like typing. */
function setBoxValue(el: TextBox, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  if (setter) setter.call(el, value)
  else el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

interface MicButtonProps {
  /** The input or textarea the words go into. */
  targetRef: RefObject<TextBox>
  /** What the box is for, e.g. "your note" -> "Speak your note". */
  label: string
  /** Keep listening through pauses until tapped again (good for notes). */
  continuous?: boolean
  /** Called once after speech ends and words were added — the box's "next step". */
  onSpeechEnd?: () => void
}

export function MicButton({ targetRef, label, continuous = false, onSpeechEnd }: MicButtonProps) {
  const [supported] = useState(() => getRecognitionCtor() !== null)
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recRef = useRef<Recognition | null>(null)
  const onSpeechEndRef = useRef(onSpeechEnd)
  onSpeechEndRef.current = onSpeechEnd

  // Stop listening if the box goes away (sheet closed, palette dismissed).
  useEffect(() => () => { recRef.current?.abort() }, [])

  if (!supported) return null

  function start() {
    const Ctor = getRecognitionCtor()
    const el = targetRef.current
    if (!Ctor || !el) return

    const rec = new Ctor()
    rec.lang = 'en-IN'
    rec.interimResults = true
    rec.continuous = continuous

    // Replace if the box is empty, otherwise add to the end.
    const existing = el.value
    const prefix = existing.trim() === '' ? '' : existing.replace(/\s*$/, ' ')
    let heard = false

    rec.onresult = e => {
      let spoken = ''
      for (let i = 0; i < e.results.length; i++) spoken += e.results[i][0].transcript
      spoken = spoken.trim()
      if (!spoken) return
      heard = true
      const box = targetRef.current
      if (box) setBoxValue(box, prefix + spoken)
    }
    rec.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setError('Microphone permission is off for this site')
      } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
        setError('Couldn’t hear that — tap the mic to try again')
      }
    }
    rec.onend = () => {
      recRef.current = null
      setListening(false)
      const box = targetRef.current
      if (box && heard) {
        box.focus()
        const end = box.value.length
        box.setSelectionRange(end, end)
        onSpeechEndRef.current?.()
      }
    }

    try {
      rec.start()
      recRef.current = rec
      setError(null)
      setListening(true)
    } catch {
      setListening(false)
    }
  }

  function toggle() {
    if (listening) recRef.current?.stop()
    else start()
  }

  const name = listening ? `Stop listening (${label})` : `Speak ${label}`

  return (
    <>
      <button
        type="button"
        className="mic-btn"
        data-listening={listening || undefined}
        aria-pressed={listening}
        aria-label={name}
        title={error ?? name}
        onClick={toggle}
      >
        <Mic size={18} aria-hidden />
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {listening ? 'Listening' : error ?? ''}
      </span>
    </>
  )
}
