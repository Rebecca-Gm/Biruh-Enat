import { mockMode } from '../config'

export function DemoBanner() {
  return (
    <div className="demo-banner" role="status">
      <strong>Demo, fictional data only.</strong> Not a real reporting service. Do not enter real
      personal information or real evidence.
      {mockMode && <span className="demo-banner__mode"> Mock mode: no server is used.</span>}
    </div>
  )
}
