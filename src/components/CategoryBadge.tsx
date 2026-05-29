import type { SignalCategory } from '../types'

const LABELS: Record<SignalCategory, string> = {
  counter: 'counter',
  candidate: 'candidate',
  named: 'mapped',
  unmapped: 'unmapped',
}

const TITLES: Record<SignalCategory, string> = {
  counter: 'Verified sequence counter — a real value, but not a physical signal',
  candidate: 'Genuinely dynamic field — meaning unconfirmed',
  named: 'Confirmed physical signal mapping',
  unmapped: 'Semantics unknown — never shown as a number',
}

export function CategoryBadge({ category }: { category: SignalCategory }) {
  return (
    <span className={`badge cat-${category}`} title={TITLES[category]}>
      {LABELS[category]}
    </span>
  )
}
