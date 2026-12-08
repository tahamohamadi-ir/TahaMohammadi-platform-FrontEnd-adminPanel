import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  Dialog,
  Notice,
  SelectField,
  TextareaField,
  TextField,
} from '@/components/ui/primitives'
import { useTr, type Translate } from '@/lib/i18n/copy'
import { EmptyState, LoadingState } from '@/components/ui/states'
import { AdminApiError } from '@/lib/api/auth'
import {
  BADGE_ICONS,
  CELEBRATION_KEYS,
  RULE_FIELDS,
  XP_KEYS,
  createBadge,
  deleteBadge,
  getGameSettings,
  listBadges,
  saveGameSettings,
  updateBadge,
  type Badge,
  type BadgeIn,
  type BadgeRule,
  type GameSettings,
} from '@/lib/api/learning'
import { LocaleTabs } from '@/pages/HomePage'

const XP_LABELS: Record<string, string> = {
  step: 'Step seen',
  quiz_first: 'Quiz right on the first try',
  quiz_later: 'Quiz right after retries',
  exercise: 'Exercise quiz (extra)',
  predict: 'Predict answer',
  goal: 'Scene goal reached',
  lesson: 'Lesson finished',
  card: 'Card reviewed (once a day each)',
}

const RULE_LABELS: Record<string, string> = {
  lessons_done: 'Lessons finished ≥ n',
  quiz_streak: 'Quizzes right in a row ≥ n',
  streak_days: 'Day streak ≥ n',
  goals_reached: 'Scene goals reached ≥ n',
  spot_correct: 'Spot-the-error quizzes solved ≥ n',
  cards_reviewed: 'Cards reviewed ≥ n',
  exam_score: 'Chapter exam score ≥ min % (optional chapter)',
  chapter_mastered: 'Every quiz of a chapter right on the first try',
}

function errorText(e: unknown, tr: Translate): string {
  if (e instanceof AdminApiError) return e.message
  return e instanceof Error ? e.message : tr('Request failed.')
}

function ruleText(rule: BadgeRule): string {
  const parts = (RULE_FIELDS[rule.type] ?? [])
    .filter((k) => rule[k] !== undefined && rule[k] !== '')
    .map((k) => `${k}=${rule[k]}`)
  return `${rule.type}${parts.length ? ` (${parts.join(', ')})` : ''}`
}

/** Learning game settings and badges (Learning v2 A4-01). */
export function LearningGamePage() {
  const tr = useTr()
  const [locale, setLocale] = useState<'en' | 'fa'>('fa')
  return (
    <section className="admin-section" aria-labelledby="game-title">
      <h1 id="game-title">{tr('Learning game')}</h1>
      <p className="admin-meta">
        {tr(
          'XP, levels, celebrations and badges shown to readers of the courses. Changes reach the site on the next build.',
        )}
      </p>
      <LocaleTabs locale={locale} onChange={setLocale} />
      <SettingsForm key={`s-${locale}`} locale={locale} />
      <BadgeTable key={`b-${locale}`} locale={locale} />
    </section>
  )
}

function SettingsForm({ locale }: { locale: string }) {
  const tr = useTr()
  const qc = useQueryClient()
  const query = useQuery({
    queryKey: ['learning-game', locale],
    queryFn: () => getGameSettings(locale),
  })
  const [draft, setDraft] = useState<GameSettings | null>(null)
  const [levels, setLevels] = useState('')
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(
    null,
  )
  useEffect(() => {
    if (query.data) {
      setDraft(query.data)
      setLevels(query.data.levelNames.join('\n'))
    }
  }, [query.data])
  const save = useMutation({
    mutationFn: (body: Partial<Omit<GameSettings, 'locale'>>) =>
      saveGameSettings(locale, body),
    onSuccess: (data) => {
      qc.setQueryData(['learning-game', locale], data)
      setNotice({ ok: true, text: 'Saved.' })
    },
    onError: (e) => setNotice({ ok: false, text: errorText(e, tr) }),
  })
  if (query.isLoading || !draft)
    return <LoadingState label="Loading settings" />
  if (query.isError)
    return (
      <Notice tone="error" title={tr('Could not load settings')}>
        {errorText(query.error, tr)}
      </Notice>
    )

  return (
    <form
      className="admin-panel"
      aria-label={tr('Game settings')}
      onSubmit={(event) => {
        event.preventDefault()
        setNotice(null)
        save.mutate({
          xpRules: draft.xpRules,
          levelStep: draft.levelStep,
          celebrations: draft.celebrations,
          levelNames: levels
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
        })
      }}
    >
      <h2>{tr('XP rules')}</h2>
      <div className="admin-section">
        {XP_KEYS.map((k) => (
          <TextField
            key={k}
            id={`xp-${k}`}
            label={XP_LABELS[k]}
            type="number"
            value={String(draft.xpRules[k] ?? 0)}
            onChange={(v) =>
              setDraft({
                ...draft,
                xpRules: { ...draft.xpRules, [k]: Number(v) || 0 },
              })
            }
          />
        ))}
      </div>
      <h2>{tr('Levels')}</h2>
      <TextField
        id="level-step"
        label={tr('XP per level')}
        type="number"
        value={String(draft.levelStep)}
        onChange={(v) => setDraft({ ...draft, levelStep: Number(v) || 0 })}
      />
      <TextareaField
        id="level-names"
        label={tr(
          'Level names, one per line (the last one repeats for higher levels)',
        )}
        rows={10}
        value={levels}
        onChange={setLevels}
      />
      <h2>{tr('Celebration text')}</h2>
      <p className="admin-meta">
        Placeholders: lesson {'{xp}'}, badge {'{title}'}, level {'{n}'} and{' '}
        {'{name}'}.
      </p>
      {CELEBRATION_KEYS.map((k) => (
        <TextField
          key={k}
          id={`cel-${k}`}
          label={k}
          value={draft.celebrations[k] ?? ''}
          onChange={(v) =>
            setDraft({
              ...draft,
              celebrations: { ...draft.celebrations, [k]: v },
            })
          }
        />
      ))}
      {notice ? (
        <Notice tone={notice.ok ? 'success' : 'error'} title={notice.text} />
      ) : null}
      <button
        type="submit"
        className="admin-button admin-button"
        disabled={save.isPending}
      >
        {tr('Save settings')}
      </button>
    </form>
  )
}

const EMPTY_BADGE: BadgeIn = {
  slug: '',
  title: '',
  description: '',
  icon: 'star',
  rule: { type: 'lessons_done', n: 1 },
  enabled: true,
}

function BadgeTable({ locale }: { locale: string }) {
  const tr = useTr()
  const qc = useQueryClient()
  const key = ['learning-badges', locale]
  const query = useQuery({ queryKey: key, queryFn: () => listBadges(locale) })
  const [editing, setEditing] = useState<{
    id: number | null
    value: BadgeIn
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Badge | null>(null)
  const refresh = () => void qc.invalidateQueries({ queryKey: key })
  const save = useMutation({
    mutationFn: ({ id, value }: { id: number | null; value: BadgeIn }) =>
      id === null ? createBadge(locale, value) : updateBadge(id, value),
    onSuccess: () => {
      setEditing(null)
      refresh()
    },
    onError: (e) => setError(errorText(e, tr)),
  })
  const remove = useMutation({
    mutationFn: (id: number) => deleteBadge(id),
    onSuccess: () => {
      setPendingDelete(null)
      refresh()
    },
    onError: (e) => {
      setPendingDelete(null)
      setError(errorText(e, tr))
    },
  })
  const toggle = useMutation({
    mutationFn: (b: Badge) => updateBadge(b.id, { enabled: !b.enabled }),
    onSuccess: refresh,
    onError: (e) => setError(errorText(e, tr)),
  })
  const rows = query.data ?? []

  return (
    <section aria-labelledby="badges-title">
      <h2 id="badges-title">{tr('Badges')}</h2>
      {error ? <Notice tone="error" title={error} /> : null}
      {query.isLoading ? (
        <LoadingState label="Loading badges" />
      ) : rows.length ? (
        <table className="admin-table">
          <thead>
            <tr>
              <th>{tr('Badge')}</th>
              <th>{tr('Icon')}</th>
              <th>{tr('Rule')}</th>
              <th>{tr('On')}</th>
              <th>
                <span className="admin-small">{tr('Actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id}>
                <td>
                  <strong>{b.title}</strong>
                  <div className="admin-meta">
                    {b.slug} · {b.description}
                  </div>
                </td>
                <td>
                  <code title={`Icon: ${b.icon}`}>{b.icon}</code>
                </td>
                <td>
                  <code>{ruleText(b.rule)}</code>
                </td>
                <td>
                  <input
                    type="checkbox"
                    aria-label={tr('Enable {title}', { title: b.title })}
                    checked={b.enabled}
                    onChange={() => toggle.mutate(b)}
                  />
                </td>
                <td className="admin-actions admin-actions--tight">
                  <button
                    type="button"
                    className="admin-button"
                    onClick={() => {
                      setError(null)
                      setEditing({
                        id: b.id,
                        value: {
                          slug: b.slug,
                          title: b.title,
                          description: b.description,
                          icon: b.icon,
                          rule: b.rule,
                          enabled: b.enabled,
                        },
                      })
                    }}
                  >
                    {tr('Edit')}
                  </button>
                  <button
                    type="button"
                    className="admin-button admin-button--secondary text-destructive"
                    onClick={() => setPendingDelete(b)}
                  >
                    {tr('Delete')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <EmptyState title={tr('No badges yet')} />
      )}
      <Dialog
        title={tr('Delete this badge?')}
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
      >
        <p>
          “{pendingDelete?.title}” will be removed for every reader. This cannot
          be undone.
        </p>
        <button
          type="button"
          className="admin-button admin-button--danger"
          disabled={remove.isPending}
          onClick={() => pendingDelete && remove.mutate(pendingDelete.id)}
        >
          {tr('Confirm delete')}
        </button>
      </Dialog>
      <button
        type="button"
        className="admin-button admin-button"
        onClick={() => {
          setError(null)
          setEditing({ id: null, value: { ...EMPTY_BADGE } })
        }}
      >
        {tr('New badge')}
      </button>
      <Dialog
        title={editing?.id === null ? tr('New badge') : tr('Edit badge')}
        open={editing !== null}
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <BadgeForm
            value={editing.value}
            busy={save.isPending}
            onCancel={() => setEditing(null)}
            onSave={(value) => save.mutate({ id: editing.id, value })}
          />
        ) : null}
      </Dialog>
    </section>
  )
}

export function BadgeForm({
  value,
  busy,
  onSave,
  onCancel,
}: {
  value: BadgeIn
  busy: boolean
  onSave: (value: BadgeIn) => void
  onCancel: () => void
}) {
  const tr = useTr()
  const [v, setV] = useState<BadgeIn>(value)
  const fields = RULE_FIELDS[v.rule.type] ?? []
  const setRule = (rule: BadgeRule) => setV({ ...v, rule })
  return (
    <form
      className="admin-panel"
      onSubmit={(event) => {
        event.preventDefault()
        const rule: BadgeRule = { type: v.rule.type }
        for (const k of fields) {
          const raw = v.rule[k]
          if (raw === undefined || raw === '') continue
          if (k === 'chapter') rule.chapter = String(raw)
          else rule[k] = Number(raw)
        }
        onSave({ ...v, rule })
      }}
    >
      <TextField
        id="badge-slug"
        label={tr('Slug')}
        value={v.slug}
        onChange={(s) => setV({ ...v, slug: s })}
      />
      <TextField
        id="badge-title"
        label={tr('Title')}
        value={v.title}
        onChange={(s) => setV({ ...v, title: s })}
      />
      <TextareaField
        id="badge-description"
        label={tr('Description')}
        rows={2}
        value={v.description}
        onChange={(s) => setV({ ...v, description: s })}
      />
      <SelectField
        id="badge-icon"
        label={tr('Icon')}
        value={v.icon}
        options={BADGE_ICONS.map((i) => ({ value: i, label: i }))}
        onChange={(s) => setV({ ...v, icon: s })}
      />
      <SelectField
        id="badge-rule"
        label={tr('Condition')}
        value={v.rule.type}
        options={Object.keys(RULE_FIELDS).map((t) => ({
          value: t,
          label: RULE_LABELS[t] ?? t,
        }))}
        onChange={(type) => setRule({ type })}
      />
      {fields.map((k) => (
        <TextField
          key={k}
          id={`badge-rule-${k}`}
          label={
            k === 'chapter'
              ? 'Chapter slug (e.g. ch3)'
              : k === 'min'
                ? 'Minimum %'
                : 'n'
          }
          type={k === 'chapter' ? 'text' : 'number'}
          value={v.rule[k] === undefined ? '' : String(v.rule[k])}
          onChange={(s) => setRule({ ...v.rule, [k]: s })}
        />
      ))}
      <div className="admin-actions admin-actions--tight">
        <button
          type="submit"
          className="admin-button admin-button"
          disabled={busy}
        >
          {tr('Save badge')}
        </button>
        <button type="button" className="admin-button" onClick={onCancel}>
          {tr('Cancel')}
        </button>
      </div>
    </form>
  )
}
