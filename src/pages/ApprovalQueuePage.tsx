import { useState } from 'react'

import { useTr } from '@/lib/i18n/copy'
import { Notice, SelectField, Table } from '@/components/ui/primitives'
import type { ApprovalStateFilter } from '@/lib/api/approvals'
import { useApprovalQueue } from '@/lib/api/hooks/useApprovals'
import { LoadingState } from '@/components/ui/states'

/** Owner approval queue (ADMIN-260/270). Read-only: rows come from the
 * imported seed records; approving is an owner decision recorded in the seed
 * package, never a staff toggle here. */
export function ApprovalQueuePage() {
  const tr = useTr()
  const [state, setState] = useState<ApprovalStateFilter>('not-approved')
  const queue = useApprovalQueue(state)

  const data = queue.data

  return (
    <main className="page">
      <h1>{tr('Owner approval queue')}</h1>
      <p className="muted">
        {tr(
          'Read-only checklist from the owner seed package. Approval is an owner decision; this page never changes it.',
        )}
      </p>

      <SelectField
        id="approval-state"
        label={tr('Approval state')}
        value={state}
        onChange={(value) => setState(value as ApprovalStateFilter)}
        options={[
          { value: 'not-approved', label: tr('Needs owner input') },
          { value: 'approved', label: tr('Approved') },
          { value: 'all', label: tr('All records') },
        ]}
      />

      {queue.isPending ? (
        <LoadingState label="Loading queue…" variant="table" />
      ) : null}
      {queue.error ? (
        <Notice tone="error" title={tr('Queue unavailable')}>
          The backend did not answer.{' '}
          <button
            type="button"
            className="admin-button admin-button--secondary"
            onClick={() => void queue.refetch()}
          >
            {tr('Retry')}
          </button>
        </Notice>
      ) : null}

      {data ? (
        <>
          <p role="status">
            {data.counts.notApproved} of {data.counts.total} records still need
            owner input ({data.counts.approved} approved).
          </p>
          <Table
            caption={tr('Owner approval queue')}
            columns={[
              {
                key: 'contentId',
                header: tr('Content ID'),
                render: (row) => <span dir="ltr">{row.contentId}</span>,
              },
              {
                key: 'title',
                header: tr('Title'),
                render: (row) => row.title || '—',
              },
              { key: 'locale', header: tr('Locale') },
              { key: 'contentType', header: tr('Type') },
              {
                key: 'approvalState',
                header: tr('Approval'),
                render: (row) => row.approvalState || '—',
              },
              {
                key: 'publicationState',
                header: tr('Publication'),
                render: (row) => row.publicationState || '—',
              },
              {
                key: 'isPublicationAllowed',
                header: tr('Publishable'),
                render: (row) =>
                  row.isPublicationAllowed
                    ? tr('yes')
                    : 'blocked until approved',
              },
            ]}
            rows={data.items}
            rowKey={(row) => row.contentId}
            emptyMessage={tr('Nothing in this state.')}
          />
        </>
      ) : null}
    </main>
  )
}
