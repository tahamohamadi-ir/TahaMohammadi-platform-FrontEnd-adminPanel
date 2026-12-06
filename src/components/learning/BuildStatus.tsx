import { useEffect, useState } from 'react'
import { getBuildStatus, type BuildStatus as Status } from '@/lib/api/learning'
import { runLabel } from '@/components/learning/build-label'

/** Public-site build bar (Learning v2 plan A1-04): the latest production
 * build from GitHub. Polls every 20 s only while a run is queued or running. */

export function BuildStatus({ pollMs = 20_000 }: { pollMs?: number }) {
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let active = true
    getBuildStatus()
      .then((s) => {
        if (active) {
          setStatus(s)
          setError(false)
        }
      })
      .catch(() => active && setError(true))
    return () => {
      active = false
    }
  }, [tick])

  const latest = status?.runs[0]
  const running = !!latest && latest.status !== 'completed'
  useEffect(() => {
    if (!running) return
    const timer = window.setTimeout(() => setTick((t) => t + 1), pollMs)
    return () => window.clearTimeout(timer)
  }, [running, pollMs, tick])

  let text: string
  if (error || status?.error) text = 'Site build status unavailable'
  else if (!status) text = 'Checking site build…'
  else if (!status.configured)
    text = 'Instant rebuild is off; the site rebuilds on a 15-minute schedule'
  else text = `Site build: ${runLabel(latest)}`

  return (
    <p className="lx-build" role="status" data-state={runLabel(latest)}>
      {text}
      {latest?.htmlUrl ? (
        <>
          {' · '}
          <a href={latest.htmlUrl} target="_blank" rel="noreferrer">
            details
          </a>
        </>
      ) : null}{' '}
      <button
        type="button"
        className="admin-button admin-button--secondary"
        onClick={() => setTick((t) => t + 1)}
      >
        Refresh
      </button>
    </p>
  )
}
