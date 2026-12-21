import { useState } from 'react'

import { MODE_OPTIONS } from '@/components/access/access-options'
import { Notice, TextField } from '@/components/ui/primitives'
import { EmptyState, LoadingState } from '@/components/ui/states'
import type { AccessMode, AccessPolicyOut } from '@/lib/api/access'
import { useAccessTree } from '@/lib/api/hooks/useAccess'
import { useTr } from '@/lib/i18n/copy'

export function AccessTreeTab({
  onSavePolicy,
  onClearOverride,
  onInspectLesson,
}: {
  onSavePolicy: (tType: string, tKey: string, mode: AccessMode) => Promise<void>
  onClearOverride: (policy: AccessPolicyOut | null) => Promise<void>
  onInspectLesson: (targetKey: string) => void
}) {
  const tr = useTr()
  const [courseFilter, setCourseFilter] = useState('')
  const tree = useAccessTree(courseFilter || undefined)

  return (
    <section className="admin-panel space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <TextField
          id="tree-course-filter"
          label="Filter by course slug"
          value={courseFilter}
          onChange={setCourseFilter}
          placeholder="e.g. calculus"
        />
      </div>

      {tree.isLoading ? <LoadingState label="Loading access tree…" /> : null}
      {tree.isError ? (
        <Notice tone="error" title="Could not load access tree">
          Check your connection and retry.
        </Notice>
      ) : null}

      {tree.data ? (
        tree.data.courses.length === 0 ? (
          <EmptyState title="No courses found." />
        ) : (
          <div className="space-y-4">
            {tree.data.courses.map((course) => (
              <div key={course.slug} className="space-y-3 rounded border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong>{course.title}</strong>{' '}
                    <code dir="ltr" className="text-muted-foreground text-xs">
                      {course.targetKey}
                    </code>
                    <span className="ms-2 rounded bg-muted px-2 py-0.5 text-xs">
                      {course.policy
                        ? tr('Override')
                        : `${tr('Inherited')} (${course.inheritedFrom})`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Access mode for ${course.title}`}
                      className="admin-input"
                      value={course.effectiveMode}
                      onChange={(e) =>
                        void onSavePolicy(
                          'course',
                          course.targetKey,
                          e.target.value as AccessMode,
                        )
                      }
                    >
                      {MODE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    {course.policy ? (
                      <button
                        type="button"
                        className="admin-button admin-button--secondary"
                        onClick={() => void onClearOverride(course.policy)}
                      >
                        Reset
                      </button>
                    ) : null}
                  </div>
                </div>

                {course.chapters.map((chap) => (
                  <div
                    key={chap.targetKey}
                    className="ms-4 space-y-2 border-s ps-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium">
                        {chap.title}{' '}
                        <span className="text-muted-foreground text-xs">
                          (
                          {chap.policy
                            ? tr('Override')
                            : `${tr('Inherited')}: ${chap.inheritedFrom}`}
                          )
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Access mode for ${chap.title}`}
                          className="admin-input"
                          value={chap.effectiveMode}
                          onChange={(e) =>
                            void onSavePolicy(
                              'chapter',
                              chap.targetKey,
                              e.target.value as AccessMode,
                            )
                          }
                        >
                          {MODE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {chap.policy ? (
                          <button
                            type="button"
                            className="admin-button admin-button--secondary"
                            onClick={() => void onClearOverride(chap.policy)}
                          >
                            Reset
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {chap.lessons.map((lesson) => (
                      <div
                        key={lesson.targetKey}
                        className="ms-4 flex flex-wrap items-center justify-between gap-2 rounded bg-muted/40 px-3 py-1.5 text-sm"
                      >
                        <span>
                          {lesson.title}{' '}
                          <span className="text-muted-foreground text-xs">
                            (
                            {lesson.policy
                              ? tr('Override')
                              : `${tr('Inherited')}: ${lesson.inheritedFrom}`}
                            )
                          </span>
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`Access mode for ${lesson.title}`}
                            className="admin-input"
                            value={lesson.effectiveMode}
                            onChange={(e) =>
                              void onSavePolicy(
                                'lesson',
                                lesson.targetKey,
                                e.target.value as AccessMode,
                              )
                            }
                          >
                            {MODE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="admin-button admin-button--secondary"
                            onClick={() => onInspectLesson(lesson.targetKey)}
                          >
                            Users
                          </button>
                          {lesson.policy ? (
                            <button
                              type="button"
                              className="admin-button admin-button--secondary"
                              onClick={() =>
                                void onClearOverride(lesson.policy)
                              }
                            >
                              Reset
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )
      ) : null}
    </section>
  )
}
