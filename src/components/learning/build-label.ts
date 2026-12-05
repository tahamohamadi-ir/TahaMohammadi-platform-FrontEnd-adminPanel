import type { BuildRun } from '@/lib/api/learning'

/** Owner-facing name of a public-site build run's state (A1-04). */
export function runLabel(run: BuildRun | undefined): string {
  if (!run) return 'No builds yet'
  if (
    run.status === 'queued' ||
    run.status === 'waiting' ||
    run.status === 'pending'
  )
    return 'Queued'
  if (run.status !== 'completed') return 'Building'
  return run.conclusion === 'success' ? 'On the site' : 'Failed'
}
