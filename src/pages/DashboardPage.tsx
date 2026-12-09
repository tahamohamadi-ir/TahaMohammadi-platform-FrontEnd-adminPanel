import { ArrowRightIcon } from 'lucide-react'
import { Link } from 'react-router-dom'

import { ADMIN_NAV_ITEMS, navLabel } from '@/components/Nav'
import { Notice } from '@/components/ui/primitives'
import { LoadingState } from '@/components/ui/states'
import { useAuth } from '@/lib/auth/AuthProvider'
import {
  useContentHealth,
  useDashboardSummary,
} from '@/lib/api/hooks/useDashboard'
import { useTr } from '@/lib/i18n/copy'
import { usePreferences } from '@/lib/preferences/PreferencesProvider'

interface Stat {
  key: string
  label: string
  value: number
  to?: string
}

function StatGrid({
  labelledBy,
  stats,
}: {
  labelledBy: string
  stats: Stat[]
}) {
  return (
    <ul className="admin-stats" aria-labelledby={labelledBy}>
      {stats.map((stat) => {
        const body = (
          <>
            <span className="admin-stat__value">{stat.value}</span>
            <span className="admin-stat__label">{stat.label}</span>
          </>
        )
        return (
          <li key={stat.key}>
            {stat.to ? (
              <Link className="admin-stat" to={stat.to}>
                {body}
              </Link>
            ) : (
              <div className="admin-stat">{body}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Dashboard + backend health/degraded status (ADMIN-140). Reads the real
 * dashboard-summary and content-health operations; every number shown comes
 * from the server, degraded media health is an explicit warning. */
export function DashboardPage() {
  const { user } = useAuth()
  const { locale } = usePreferences()
  const tr = useTr()
  const summary = useDashboardSummary()
  const health = useContentHealth()

  const isPending = summary.isPending || health.isPending
  const failure = summary.error ?? health.error ?? null
  const retry = () => {
    void summary.refetch()
    void health.refetch()
  }
  const ready = !isPending && !failure
  const healthData = health.data

  const missingAlt = healthData?.missingAltMedia ?? 0
  const orphans = healthData?.orphanMedia ?? 0
  const incomplete = healthData?.incompleteTranslations ?? 0
  const warnings = [
    missingAlt > 0 &&
      (missingAlt === 1
        ? tr('1 media item is missing alt text')
        : tr('{count} media items are missing alt text', {
            count: missingAlt,
          })),
    orphans > 0 &&
      (orphans === 1
        ? tr('1 media item is not used anywhere')
        : tr('{count} media items are not used anywhere', { count: orphans })),
    incomplete > 0 &&
      (incomplete === 1
        ? tr('1 translation is incomplete')
        : tr('{count} translations are incomplete', { count: incomplete })),
  ].filter((line): line is string => Boolean(line))

  const typeStats: Stat[] = Object.entries(
    summary.data?.contentCounts ?? {},
  ).map(([key, value]) => {
    const item = ADMIN_NAV_ITEMS.find((nav) => nav.to === `/content/${key}`)
    return {
      key,
      value,
      label: item ? navLabel(item, locale) : key,
      to: item?.to,
    }
  })

  return (
    <main className="page">
      <h1>{tr('Dashboard')}</h1>
      <p className="muted">
        {tr('Signed in as')} <strong>{user?.displayName ?? user?.email}</strong>
        {user?.mfaEnrolled ? ` · ${tr('MFA enrolled')}` : ''}
      </p>

      {isPending ? (
        <LoadingState label={tr('Loading dashboard…')} variant="cards" />
      ) : null}

      {failure && !(user?.mfaEnrolled && !user.otpVerified) ? (
        <>
          <Notice tone="error" title={tr('Dashboard unavailable')}>
            {tr(
              'The backend did not answer. Check the API origin and try again.',
            )}
          </Notice>
          <p>
            <button type="button" className="admin-button" onClick={retry}>
              {tr('Retry')}
            </button>
          </p>
        </>
      ) : null}

      {ready && healthData ? (
        <>
          {warnings.length > 0 ? (
            <Notice tone="warning" title={tr('Needs attention')}>
              <ul className="m-0 list-disc ps-4">
                {warnings.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {missingAlt + orphans > 0 ? (
                <Link to="/media">{tr('Open the media library')}</Link>
              ) : null}
            </Notice>
          ) : (
            <p role="status">{tr('All health indicators are clear.')}</p>
          )}

          <section aria-labelledby="dashboard-status">
            <h2 id="dashboard-status">{tr('Content by status')}</h2>
            <StatGrid
              labelledBy="dashboard-status"
              stats={[
                { key: 'draft', label: tr('Drafts'), value: healthData.drafts },
                {
                  key: 'review',
                  label: tr('In review'),
                  value: healthData.review,
                  to: '/approvals',
                },
                {
                  key: 'scheduled',
                  label: tr('Scheduled'),
                  value: healthData.scheduled,
                },
                {
                  key: 'published',
                  label: tr('Published'),
                  value: healthData.published,
                },
                {
                  key: 'archived',
                  label: tr('Archived'),
                  value: healthData.archived,
                },
              ]}
            />
          </section>
        </>
      ) : null}

      {ready && typeStats.length > 0 ? (
        <section aria-labelledby="dashboard-types">
          <h2 id="dashboard-types">{tr('Content by type')}</h2>
          <p className="muted">
            {tr('All records, in both languages and every status.')}
          </p>
          <StatGrid labelledBy="dashboard-types" stats={typeStats} />
        </section>
      ) : null}

      <section aria-labelledby="dashboard-publishing" className="admin-section">
        <h2 id="dashboard-publishing">{tr('Publishing')}</h2>
        <p className="muted">
          {tr(
            'Saving updates the record here right away. The public site is rebuilt afterwards, in the background.',
          )}
        </p>
        <p>
          <Link
            className="admin-button admin-button--secondary"
            to="/publication-jobs"
          >
            {tr('View publication jobs')}
            <ArrowRightIcon
              className="size-4 rtl:rotate-180"
              aria-hidden="true"
            />
          </Link>
        </p>
      </section>
    </main>
  )
}
