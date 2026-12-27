import type { Story } from '../../lib/types'
import { availableChips, type ChipId } from '../../lib/regulator'

interface Props {
  stories: Story[]
  value: ChipId
  onChange: (id: ChipId) => void
}

/** Calm filter row for Legal & Regulatory. Chips with nothing behind them are not shown. */
export function RegulatorChips({ stories, value, onChange }: Props) {
  const chips = availableChips(stories)
  if (chips.length <= 2) return null   // "All" plus one other would not narrow anything useful
  return (
    <div role="group" aria-label="Filter by regulator or topic" className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
      {chips.map(c => {
        const on = c.id === value
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(c.id)}
            className={`shrink-0 whitespace-nowrap rounded-full border text-[13px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
              on ? 'border-accent bg-accent text-canvas font-medium' : 'border-rule bg-surface-2 text-ink-2 hover:text-ink'
            }`}
            style={{ minHeight: 44, padding: '0 16px', fontFamily: 'var(--font-sans)' }}
          >
            {c.label}
          </button>
        )
      })}
    </div>
  )
}
