import type { JlrGear } from '../../lib/jlrDecoders'

export function GearBadge({
  gear,
  size = 'md',
}: {
  gear: JlrGear
  size?: 'sm' | 'md' | 'lg'
}) {
  return <span className={`gear-badge gear-${gear} gear-${size}`}>{gear}</span>
}
