interface Props {
  value: number | null
  unit: string
  label: string
  guessed: boolean
}

export function NumericReadout({ value, unit, label, guessed }: Props) {
  const isUnmapped = value === null
  return (
    <div className="gauge numeric">
      <div className="gauge-label">
        {label}
        {guessed ? (
          <span className="badge">guessed</span>
        ) : (
          <span className="badge muted">unmapped</span>
        )}
      </div>
      <div className="numeric-value mono">
        {isUnmapped ? '—' : Number.isInteger(value) ? value : value.toFixed(2)}
        {unit && <span className="numeric-unit"> {unit}</span>}
      </div>
    </div>
  )
}
