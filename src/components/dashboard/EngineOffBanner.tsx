import { useStore } from '../../store'

export function EngineOffBanner() {
  const engineOff = useStore((s) => s.engineOff)
  const dismissed = useStore((s) => s.bannerDismissed)
  const dismiss = useStore((s) => s.dismissBanner)

  if (!engineOff || !engineOff.likelyEngineOff || dismissed) return null

  return (
    <div className="banner rise" role="status">
      <span className="banner-icon" aria-hidden>
        ⚑
      </span>
      <div className="banner-body">
        <strong>This log appears to be engine-off (ignition / accessory only).</strong>{' '}
        No powertrain signals (RPM, coolant, throttle) are confirmed in this capture,
        so their gauges read <code>—</code>. The fastest-changing frames are sequence
        counters, not sensor values. To decode engine signals, capture a log with the
        engine running.
        <div className="banner-evidence mono">
          {engineOff.counterIds} counter ID{engineOff.counterIds === 1 ? '' : 's'} ·{' '}
          {engineOff.candidateIds} candidate
          {engineOff.candidateIds === 1 ? '' : 's'} to investigate ·{' '}
          {engineOff.staticIds} static/enum
        </div>
      </div>
      <button className="btn banner-dismiss" onClick={dismiss}>
        Dismiss
      </button>
    </div>
  )
}
