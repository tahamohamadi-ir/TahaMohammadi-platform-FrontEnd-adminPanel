import { useState } from 'react'
import { useTr } from '@/lib/i18n/copy'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { DateText } from '@/components/ui/DateText'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { Dialog, Notice, SelectField } from '@/components/ui/primitives'
import { AdminApiError, adminJson } from '@/lib/api/auth'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { SendIcon } from 'lucide-react'

export interface PublicationJobOut {
  id: string
  state: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled' | string
  locale: string | null
  requestedRevision: string
  deployedRevision: string | null
  affectedPaths: string[]
  revokedPaths: string[]
  removalState: 'not_requested' | 'pending' | 'removed' | string
  createdAt: string
  startedAt: string | null
  finishedAt: string | null
  errorCode: string | null
  updatedAt: string
}

export interface PublicationJobListOut {
  count: number
  items: PublicationJobOut[]
}

const PAGE_SIZE = 25

function shortId(id: string) {
  return id.length > 12 ? id.slice(0, 8) : id
}

/** Publication jobs monitor (PU-12-jobs, §I06).
 * Distinguishes CMS data saves from asynchronous site deployments.
 * Surfaces pending removals, safe error codes, and idempotent retry. */
export function PublicationJobsPage() {
  const tr = useTr()
  const queryClient = useQueryClient()
  const [stateFilter, setStateFilter] = useState<string>('all')
  const [localeFilter, setLocaleFilter] = useState<string>('all')
  const [page, setPage] = useState(1)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmCancelAll, setConfirmCancelAll] = useState(false)
  const [bulkPending, setBulkPending] = useState(false)

  const queryKey = [
    'publication-jobs',
    stateFilter,
    localeFilter,
    page,
  ] as const

  const jobsQuery = useQuery({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        page_size: String(PAGE_SIZE),
      })
      if (stateFilter !== 'all') params.set('state', stateFilter)
      if (localeFilter !== 'all') params.set('locale', localeFilter)
      return adminJson<PublicationJobListOut>(
        `/publication-jobs?${params.toString()}`,
      )
    },
    refetchInterval: 10000,
  })

  const retryMutation = useMutation({
    mutationFn: async (job: PublicationJobOut) => {
      const idempotencyKey = `retry-${job.id}-${Date.now()}`
      return adminJson<PublicationJobOut>(`/publication-jobs/${job.id}/retry`, {
        method: 'POST',
        headers: {
          'If-Match': job.updatedAt,
          'Idempotency-Key': idempotencyKey,
        },
      })
    },
    onSuccess: (retriedJob) => {
      setMessage(`Retry job enqueued (${retriedJob.id}).`)
      setError(null)
      void queryClient.invalidateQueries({ queryKey: ['publication-jobs'] })
    },
    onError: (caught) => {
      setMessage(null)
      setError(
        caught instanceof AdminApiError
          ? caught.message
          : 'Failed to retry publication job.',
      )
    },
  })

  const cancelMutation = useMutation({
    mutationFn: async (job: PublicationJobOut) =>
      adminJson<PublicationJobOut>(`/publication-jobs/${job.id}/cancel`, {
        method: 'POST',
      }),
    onSuccess: () => {
      setMessage('Job cancelled.')
      setError(null)
      void queryClient.invalidateQueries({ queryKey: ['publication-jobs'] })
    },
    onError: (caught) => {
      setMessage(null)
      setError(
        caught instanceof AdminApiError
          ? caught.message
          : 'Failed to cancel the job.',
      )
    },
  })

  async function cancelAllQueued() {
    setBulkPending(true)
    try {
      const result = await adminJson<{ cancelled: number }>(
        '/publication-jobs/cancel-queued',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            localeFilter === 'all' ? {} : { locale: localeFilter },
          ),
        },
      )
      setMessage(`Cancelled ${result.cancelled} queued job(s).`)
      setError(null)
    } catch (caught) {
      setMessage(null)
      setError(
        caught instanceof AdminApiError
          ? caught.message
          : 'Failed to cancel queued jobs.',
      )
    } finally {
      setConfirmCancelAll(false)
      setBulkPending(false)
      void queryClient.invalidateQueries({ queryKey: ['publication-jobs'] })
    }
  }

  async function retryAllFailed() {
    setBulkPending(true)
    try {
      const params = new URLSearchParams({
        page: '1',
        page_size: '50',
        state: 'failed',
      })
      if (localeFilter !== 'all') params.set('locale', localeFilter)
      const failed = await adminJson<PublicationJobListOut>(
        `/publication-jobs?${params.toString()}`,
      )
      for (const job of failed.items) {
        await adminJson<PublicationJobOut>(
          `/publication-jobs/${job.id}/retry`,
          {
            method: 'POST',
            headers: {
              'If-Match': job.updatedAt,
              'Idempotency-Key': `retry-${job.id}-${Date.now()}`,
            },
          },
        )
      }
      setMessage(
        `Re-queued ${failed.items.length} failed job(s)${
          failed.count > failed.items.length
            ? ` of ${failed.count}; run it again for the rest`
            : ''
        }.`,
      )
      setError(null)
    } catch (caught) {
      setMessage(null)
      setError(
        caught instanceof AdminApiError
          ? caught.message
          : 'Failed to retry failed jobs.',
      )
    } finally {
      setBulkPending(false)
      void queryClient.invalidateQueries({ queryKey: ['publication-jobs'] })
    }
  }

  return (
    <main className="page">
      <h1>{tr('Publication jobs')}</h1>

      {/* Save vs. Site Deployment Distinction Banner */}
      <section
        aria-labelledby="deployment-explainer"
        className="admin-panel max-w-4xl bg-muted"
      >
        <h2 id="deployment-explainer" className="text-base">
          {tr('Save vs. Site Deployment')}
        </h2>
        <p className="m-0">
          <strong>CMS Saves</strong> persist content changes immediately to the
          database with lifecycle controls.
          <strong> Site Deployment</strong> is an asynchronous background
          process that generates, tests, and publishes static site pages. When
          content is published or unpublished, a publication job is queued.
        </p>
      </section>

      {message ? <p role="status">{message}</p> : null}
      {error ? (
        <Notice tone="error" title={tr('Action failed')}>
          {error}
        </Notice>
      ) : null}

      {/* Filters */}
      <div className="admin-filter-bar">
        <SelectField
          id="state-filter"
          label={tr('Filter by state')}
          value={stateFilter}
          onChange={(value) => {
            setStateFilter(value)
            setPage(1)
          }}
          options={[
            { value: 'all', label: tr('All states') },
            { value: 'queued', label: tr('Queued') },
            { value: 'running', label: tr('Running') },
            { value: 'succeeded', label: 'Succeeded' },
            { value: 'failed', label: tr('Failed') },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
        <SelectField
          id="locale-filter"
          label={tr('Filter by locale')}
          value={localeFilter}
          onChange={(value) => {
            setLocaleFilter(value)
            setPage(1)
          }}
          options={[
            { value: 'all', label: tr('All locales') },
            { value: 'en', label: 'English (en)' },
            { value: 'fa', label: 'فارسی (fa)' },
          ]}
        />
        <button
          type="button"
          className="admin-button admin-button--secondary"
          onClick={() => void jobsQuery.refetch()}
          disabled={jobsQuery.isFetching}
        >
          {jobsQuery.isFetching ? tr('Refreshing…') : tr('Refresh jobs')}
        </button>
        <button
          type="button"
          className="admin-button admin-button--secondary"
          onClick={() => setConfirmCancelAll(true)}
          disabled={bulkPending}
        >
          Cancel all queued
        </button>
        <button
          type="button"
          className="admin-button admin-button--secondary"
          onClick={() => void retryAllFailed()}
          disabled={bulkPending}
        >
          Retry all failed
        </button>
      </div>

      {jobsQuery.isPending ? (
        <LoadingState label="Loading publication jobs…" variant="table" />
      ) : null}
      {jobsQuery.error ? (
        <Notice tone="error" title={tr('Failed to load publication jobs')}>
          Unable to retrieve publication jobs from backend.{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => void jobsQuery.refetch()}
          >
            {tr('Retry')}
          </button>
        </Notice>
      ) : null}

      {jobsQuery.data ? (
        <div
          className="admin-table-scroll"
          tabIndex={0}
          role="region"
          aria-label="Publication jobs table"
        >
          <table className="admin-table">
            <caption className="admin-table__caption">
              Publication Jobs ({jobsQuery.data.count} total)
            </caption>
            <thead>
              <tr>
                <th scope="col">{tr('Job ID')}</th>
                <th scope="col">{tr('State')}</th>
                <th scope="col">{tr('Locale')}</th>
                <th scope="col">{tr('Revision')}</th>
                <th scope="col">{tr('Affected / Revoked paths')}</th>
                <th scope="col">{tr('Removal state')}</th>
                <th scope="col">{tr('Timestamps')}</th>
                <th scope="col">{tr('Actions')}</th>
              </tr>
            </thead>
            <tbody>
              {jobsQuery.data.items.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={SendIcon}
                      title={tr('No publication jobs found.')}
                      description={tr(
                        'Publishing or unpublishing content queues a job here.',
                      )}
                      className="my-1 border-0 bg-transparent py-6"
                    />
                  </td>
                </tr>
              ) : (
                jobsQuery.data.items.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <code title={job.id}>{shortId(job.id)}</code>
                      {job.errorCode ? (
                        <div className="admin-small mt-1 text-destructive">
                          Error: <strong>{job.errorCode}</strong>
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <StatusBadge status={job.state} />
                    </td>
                    <td>{job.locale ?? 'all'}</td>
                    <td>
                      <div>
                        <small className="muted">Req:</small>{' '}
                        <code>{job.requestedRevision}</code>
                      </div>
                      {job.deployedRevision ? (
                        <div>
                          <small className="muted">Dep:</small>{' '}
                          <code>{job.deployedRevision}</code>
                        </div>
                      ) : null}
                    </td>
                    <td>
                      {job.affectedPaths.length > 0 ? (
                        <details>
                          <summary>
                            Affected ({job.affectedPaths.length})
                          </summary>
                          <ul className="admin-small m-0 ps-5" dir="ltr">
                            {job.affectedPaths.map((p) => (
                              <li key={p}>{p}</li>
                            ))}
                          </ul>
                        </details>
                      ) : null}
                      {job.revokedPaths.length > 0 ? (
                        <details className="mt-1">
                          <summary className="text-destructive">
                            Revoked ({job.revokedPaths.length})
                          </summary>
                          <ul className="admin-small m-0 ps-5" dir="ltr">
                            {job.revokedPaths.map((p) => (
                              <li key={p}>{p}</li>
                            ))}
                          </ul>
                        </details>
                      ) : null}
                    </td>
                    <td>
                      <span
                        className={
                          job.removalState === 'pending'
                            ? 'font-bold text-warning'
                            : undefined
                        }
                      >
                        {job.removalState}
                      </span>
                    </td>
                    <td>
                      <div className="text-xs">
                        <div>
                          {tr('Created:')}{' '}
                          <DateText value={job.createdAt} withTime />
                        </div>
                        {job.finishedAt ? (
                          <div>
                            Finished:{' '}
                            <DateText value={job.finishedAt} withTime />
                          </div>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      {job.state === 'failed' ? (
                        <button
                          type="button"
                          className="admin-button admin-button--secondary"
                          aria-label={`Retry job ${job.id}`}
                          disabled={retryMutation.isPending}
                          onClick={() => retryMutation.mutate(job)}
                        >
                          {retryMutation.isPending ? 'Retrying…' : 'Retry'}
                        </button>
                      ) : job.state === 'queued' ? (
                        <button
                          type="button"
                          className="admin-button admin-button--secondary"
                          aria-label={`Cancel job ${job.id}`}
                          disabled={cancelMutation.isPending}
                          onClick={() => cancelMutation.mutate(job)}
                        >
                          {tr('Cancel')}
                        </button>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <nav
            className="mt-3 flex items-center gap-3"
            aria-label="Publication jobs pages"
          >
            <button
              type="button"
              className="admin-button admin-button--secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              {tr('Previous')}
            </button>
            <span>
              Page {page} of{' '}
              {Math.max(1, Math.ceil(jobsQuery.data.count / PAGE_SIZE))}
            </span>
            <button
              type="button"
              className="admin-button admin-button--secondary"
              disabled={page * PAGE_SIZE >= jobsQuery.data.count}
              onClick={() => setPage((p) => p + 1)}
            >
              {tr('Next')}
            </button>
          </nav>
        </div>
      ) : null}
      <Dialog
        title="Cancel all queued jobs?"
        open={confirmCancelAll}
        onClose={() => setConfirmCancelAll(false)}
      >
        <p>
          Every queued job
          {localeFilter === 'all' ? '' : ` in ${localeFilter}`} is cancelled.
          Jobs a runner already started are not touched. Content stays
          published; only the pending site rebuild requests are dropped.
        </p>
        <button
          type="button"
          className="admin-button"
          disabled={bulkPending}
          onClick={() => void cancelAllQueued()}
        >
          Confirm cancel
        </button>
      </Dialog>
    </main>
  )
}
