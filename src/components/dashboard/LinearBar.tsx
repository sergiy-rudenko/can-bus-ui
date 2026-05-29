interface Props {
  value: number | null
  min: number
  max: number
  unit: string
  label: string
  guessed: boolean
}

export function LinearBar({ value, min, max, unit, label, guessed }: Props) {
  const isUnmapped = value === null
  const frac = isUnmapped
    ? 0
    : Math.max(0, Math.min(1, (value - min) / (max - min || 1)))

  return (
    <div className="gauge bar">
      <div className="bar-head">
        <span className="gauge-label">
          {label}
          {guessed ? (
            <span className="badge">guessed</span>
          ) : (
            <span className="badge muted">unmapped</span>
          )}
        </span>
        <span className="bar-value mono">
          {isUnmapped ? '—' : value.toFixed(Math.abs(value) >= 100 ? 0 : 1)}
          <span className="bar-unit"> {unit}</span>
        </span>
      </div>
      <div className="bar-track">
        <div
          className="bar-fill"
          style={{ width: `${frac * 100}%`, opacity: isUnmapped ? 0.15 : 1 }}
        />
        <div className="bar-ticks">
          {Array.from({ length: 11 }).map((_, i) => (
            <span key={i} />
          ))}
        </div>
      </div>
      <div className="bar-scale mono">
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  )
}
