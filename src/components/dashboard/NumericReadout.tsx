import type { SignalCategory } from '../../types'
import { CategoryBadge } from '../CategoryBadge'

interface Props {
  value: number | null
  unit: string
  label: string
  category: SignalCategory
}

export function NumericReadout({ value, unit, label, category }: Props) {
  const isUnmapped = value === null
  return (
    <div className="gauge numeric">
      <div className="gauge-label">
        {label}
        <CategoryBadge category={category} />
      </div>
      <div className="numeric-value mono">
        {isUnmapped ? '—' : Number.isInteger(value) ? value : value.toFixed(2)}
        {unit && <span className="numeric-unit"> {unit}</span>}
      </div>
    </div>
  )
}
