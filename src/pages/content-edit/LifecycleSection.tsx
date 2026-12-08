import { useState } from 'react'

import { StatusBadge } from '@/components/ui/StatusBadge'
import { Dialog, Notice, TextField } from '@/components/ui/primitives'
import { useCopy, useTr } from '@/lib/i18n/copy'
import { canTransition } from '@/pages/content-edit/lifecycle-transitions'

/** Lifecycle transitions (review / publish / schedule / archive). Publish and
 * schedule always pass through a confirmation dialog; the backend validates
 * every transition and the page shows its failure. */
export function LifecycleSection({
  currentStatus,
  busy,
  approvalBlocked,
  onTransition,
}: {
  currentStatus: string
  busy: boolean
  approvalBlocked: boolean
  onTransition: (to: string, scheduledFor?: string | null) => Promise<void>
}) {
  const tr = useTr()
  const [confirmPublish, setConfirmPublish] = useState(false)
  const [confirmSchedule, setConfirmSchedule] = useState(false)
  const [confirmArchive, setConfirmArchive] = useState(false)
  const t = useCopy()
  const can = (to: string) => canTransition(currentStatus, to)
  // One primary action per state: review → Publish, otherwise the next step.
  const publishIsPrimary = currentStatus === 'review'
  const [scheduledFor, setScheduledFor] = useState('')

  async function runTransition(to: string, at?: string | null) {
    await onTransition(to, at)
    setConfirmPublish(false)
    setConfirmArchive(false)
  }

  return (
    <section aria-labelledby="lifecycle-title" className="admin-panel">
      <h2 id="lifecycle-title">{tr('Lifecycle')}</h2>
      <p>
        {tr('Current status:')} <StatusBadge status={currentStatus} />
      </p>
      <p className="muted">
        {tr(
          'Transitions are validated by the backend; failures are shown here.',
        )}
      </p>
      <div className="admin-filter-bar">
        {can('draft') ? (
          <button
            type="button"
            className="admin-button admin-button--secondary"
            disabled={busy}
            onClick={() => void runTransition('draft')}
          >
            {t('backToDraft')}
          </button>
        ) : null}
        {can('review') ? (
          <button
            type="button"
            className={
              currentStatus === 'draft'
                ? 'admin-button'
                : 'admin-button admin-button--secondary'
            }
            disabled={busy}
            onClick={() => void runTransition('review')}
          >
            {t('submitForReview')}
          </button>
        ) : null}
        {can('published') && approvalBlocked ? (
          <Notice tone="warning" title={tr('Owner approval required')}>
            {tr(
              'The seed record for this content has not been approved by the owner yet; publish is blocked until then (server-enforced).',
            )}
          </Notice>
        ) : null}
        {can('published') ? (
          <button
            type="button"
            className={
              publishIsPrimary
                ? 'admin-button'
                : 'admin-button admin-button--secondary'
            }
            disabled={busy || approvalBlocked}
            onClick={() => setConfirmPublish(true)}
          >
            {t('publish')}
          </button>
        ) : null}
        {can('scheduled') ? (
          <button
            type="button"
            className="admin-button admin-button--secondary"
            disabled={busy}
            onClick={() => setConfirmSchedule(true)}
          >
            {t('schedule')}
          </button>
        ) : null}
        {can('archived') ? (
          <button
            type="button"
            className="admin-button admin-button--secondary"
            disabled={busy}
            onClick={() => setConfirmArchive(true)}
          >
            {t('archive')}
          </button>
        ) : null}
      </div>

      <Dialog
        title={tr('Schedule publication')}
        open={confirmSchedule}
        onClose={() => setConfirmSchedule(false)}
      >
        <TextField
          id="schedule-at"
          label={tr('Publish at')}
          type="datetime-local"
          value={scheduledFor}
          onChange={setScheduledFor}
        />
        <button
          type="button"
          className="admin-button"
          disabled={busy || !scheduledFor}
          onClick={() =>
            void runTransition(
              'scheduled',
              scheduledFor ? new Date(scheduledFor).toISOString() : null,
            )
          }
        >
          {tr('Confirm schedule')}
        </button>
      </Dialog>

      <Dialog
        title={tr('Archive this content?')}
        open={confirmArchive}
        onClose={() => setConfirmArchive(false)}
      >
        <p>
          {tr(
            'Archiving removes this record from the public site on the next build.',
          )}
        </p>
        <button
          type="button"
          className="admin-button"
          disabled={busy}
          onClick={() => void runTransition('archived')}
        >
          {tr('Confirm archive')}
        </button>
      </Dialog>

      <Dialog
        title={tr('Publish this content?')}
        open={confirmPublish}
        onClose={() => setConfirmPublish(false)}
      >
        <p>{tr('Publishing makes this record visible on the public site.')}</p>
        <button
          type="button"
          className="admin-button"
          disabled={busy}
          onClick={() => void runTransition('published')}
        >
          {tr('Confirm publish')}
        </button>
      </Dialog>
    </section>
  )
}
