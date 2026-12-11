import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { Notice, Table } from '@/components/ui/primitives'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { AdminApiError } from '@/lib/api/auth'
import {
  getRoadmap,
  listRoadmaps,
  setRoadmapPublished,
  type RoadmapAdmin,
  type RoadmapAdminDetail,
} from '@/lib/api/learning'
import { useTr, type Translate } from '@/lib/i18n/copy'

function errorText(e: unknown, tr: Translate): string {
  if (e instanceof AdminApiError) return e.message
  return e instanceof Error ? e.message : tr('Request failed.')
}

function when(value: string | null): string {
  return value ? new Date(value).toLocaleString() : '—'
}

/** Learning roadmaps (ROADMAP-V1): list, link report, preview, publish. */
export function RoadmapsPage() {
  const tr = useTr()
  const [open, setOpen] = useState<string | null>(null)
  const query = useQuery({ queryKey: ['roadmaps'], queryFn: listRoadmaps })
  return (
    <section className="admin-section" aria-labelledby="roadmaps-title">
      <h1 id="roadmaps-title">{tr('Roadmaps')}</h1>
      <p className="admin-meta">
        {tr(
          'Roadmap text is written in the courses repository (roadmaps/*.yaml) and arrives here after a merge. A new roadmap is a draft until you publish it; a published one takes new text on its own.',
        )}
      </p>
      {query.isLoading ? (
        <LoadingState label={tr('Loading roadmaps')} />
      ) : query.isError ? (
        <Notice tone="error" title={tr('Could not load roadmaps')}>
          {errorText(query.error, tr)}
        </Notice>
      ) : !query.data?.length ? (
        <EmptyState title={tr('No roadmaps yet')} />
      ) : (
        <Table<RoadmapAdmin>
          caption={tr('Roadmaps')}
          rows={query.data}
          rowKey={(row) => row.slug}
          columns={[
            {
              key: 'slug',
              header: tr('Roadmap'),
              render: (row) => (
                <button
                  type="button"
                  className="admin-link"
                  aria-expanded={open === row.slug}
                  onClick={() => setOpen(open === row.slug ? null : row.slug)}
                >
                  {row.titleFa || row.titleEn || row.slug}
                  <span className="admin-meta"> ({row.slug})</span>
                </button>
              ),
            },
            {
              key: 'kind',
              header: tr('Kind'),
              render: (row) =>
                row.kind === 'role' ? tr('Role or skill') : tr('Subject'),
            },
            {
              key: 'status',
              header: tr('Status'),
              render: (row) => tr(row.status),
            },
            { key: 'version', header: tr('Version') },
            { key: 'nodeCount', header: tr('Steps') },
            {
              key: 'warningCount',
              header: tr('Link warnings'),
              render: (row) => String(row.warningCount),
            },
            {
              key: 'syncedAt',
              header: tr('Last sync'),
              render: (row) => when(row.syncedAt),
            },
          ]}
        />
      )}
      {open ? <RoadmapDetail key={open} slug={open} /> : null}
    </section>
  )
}

export function RoadmapDetail({ slug }: { slug: string }) {
  const tr = useTr()
  const qc = useQueryClient()
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(
    null,
  )
  const query = useQuery({
    queryKey: ['roadmap', slug],
    queryFn: () => getRoadmap(slug),
  })
  const toggle = useMutation({
    mutationFn: (published: boolean) => setRoadmapPublished(slug, published),
    onSuccess: (row) => {
      setNotice({
        ok: true,
        text:
          row.status === 'published'
            ? tr('Published. The site rebuilds in a few minutes.')
            : tr('Back to draft. The site rebuilds in a few minutes.'),
      })
      void qc.invalidateQueries({ queryKey: ['roadmaps'] })
      void qc.invalidateQueries({ queryKey: ['roadmap', slug] })
    },
    onError: (e) => setNotice({ ok: false, text: errorText(e, tr) }),
  })
  if (query.isLoading) return <LoadingState label={tr('Loading roadmap')} />
  if (query.isError || !query.data)
    return (
      <Notice tone="error" title={tr('Could not load roadmap')}>
        {errorText(query.error, tr)}
      </Notice>
    )
  const row: RoadmapAdminDetail = query.data
  const published = row.status === 'published'
  return (
    <article className="admin-panel" aria-label={row.slug}>
      <h2>{row.titleFa || row.titleEn}</h2>
      <p className="admin-meta">
        {tr('Source')}: {row.source || '—'} · {tr('Published at')}:{' '}
        {when(row.publishedAt)}
      </p>
      {notice ? (
        <Notice
          tone={notice.ok ? 'success' : 'error'}
          title={notice.ok ? tr('Done') : tr('Action failed')}
        >
          {notice.text}
        </Notice>
      ) : null}
      <p>
        <button
          type="button"
          className="admin-button"
          disabled={toggle.isPending}
          onClick={() => {
            const message = published
              ? tr('Take this roadmap off the site?')
              : tr('Publish this roadmap on the site?')
            if (window.confirm(message)) toggle.mutate(!published)
          }}
        >
          {published ? tr('Unpublish') : tr('Publish')}
        </button>
      </p>
      <h3>{tr('Link warnings')}</h3>
      {row.linkReport.length ? (
        <ul>
          {row.linkReport.map((issue, i) => (
            <li key={i}>
              <code>{issue.code}</code> {issue.message}
            </li>
          ))}
        </ul>
      ) : (
        <p className="admin-meta">
          {tr('Every link points at something that exists.')}
        </p>
      )}
      {Object.entries(row.preview).map(([locale, preview]) => (
        <section key={locale} aria-label={`${tr('Preview')} ${locale}`}>
          <h3>
            {tr('Preview')} ({locale}) — {preview.onSiteCount}/
            {preview.nodeCount} {tr('steps have published content')}
          </h3>
          {preview.stages.map((stage) => (
            <div key={stage.id}>
              <h4>{stage.title}</h4>
              <ul>
                {stage.nodes.map((node) => (
                  <li key={node.id} data-state={node.contentState}>
                    <strong>{node.label}</strong>{' '}
                    <span className="admin-meta">
                      [{tr(node.importance)} · {tr(node.contentState)}]
                    </span>
                    {node.links.length ? (
                      <ul>
                        {node.links.map((link, i) => (
                          <li key={i}>
                            {link.published ? '✓' : '✗'} {link.kind}:{' '}
                            {link.href ? (
                              <a
                                href={link.href}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {link.title}
                              </a>
                            ) : (
                              <span>
                                {link.ref} (
                                {tr('not published in this language')})
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </article>
  )
}
