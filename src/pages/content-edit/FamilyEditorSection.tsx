import { useEffect, useState } from 'react'
import { ArticleFields } from '@/components/editor/article-fields'
import { BookFields } from '@/components/editor/book-fields'
import { CollectionFields } from '@/components/editor/collection-fields'
import { CourseFields } from '@/components/editor/course-fields'
import { ChapterManager } from '@/components/editor/chapter-manager'
import { LanguageVersionsPanel } from '@/components/learning/LanguageVersionsPanel'
import { BuildStatus } from '@/components/learning/BuildStatus'
import { LessonLearningPanel } from '@/components/learning/LessonLearningPanel'
import { LearningImportPanel } from '@/pages/content-edit/LearningImportPanel'
import { CreativeFields } from '@/components/editor/creative-fields'
import { LessonFields } from '@/components/editor/lesson-fields'
import { ProfileFields } from '@/components/editor/profile-fields'
import { ProjectFields } from '@/components/editor/project-fields'
import { PublicationFields } from '@/components/editor/publication-fields'
import { ResearchFields } from '@/components/editor/research-fields'
import { ResourceFields } from '@/components/editor/resource-fields'
import { SeriesFields } from '@/components/editor/series-fields'
import { TalkFields } from '@/components/editor/talk-fields'

/** Generic structured-metadata section for the PU-10 family editors.
 * Each family packet renders its own `*-fields` component through this shell.
 * Values stay local and are handed up through `onValues`; the page's single
 * Save sends them together with the metadata under one `If-Match`, so there is
 * one save, one conflict path and no second write racing the first. */
export function FamilyEditorSection({
  title,
  initialFields,
  saving,
  onValues,
  children,
}: {
  title: string
  initialFields: Record<string, unknown>
  saving: boolean
  onValues: (values: Record<string, unknown>) => void
  children: (controls: {
    values: Record<string, unknown>
    setField: (key: string, value: unknown) => void
    saving: boolean
  }) => React.ReactNode
}) {
  const [values, setValues] = useState<Record<string, unknown>>(initialFields)

  useEffect(() => {
    onValues(values)
  }, [values, onValues])

  function setField(key: string, value: unknown) {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  return (
    <section aria-label={title}>
      <h2>{title}</h2>
      {children({ values, setField, saving })}
    </section>
  )
}

type FamilyControls = {
  values: Record<string, unknown>
  setField: (key: string, value: unknown) => void
  saving: boolean
}

/** One entry per content family that has a structured-metadata editor.
 * `keyPrefix` keeps each section's React key (and so its local draft reset
 * on every server `updatedAt`) exactly as before the split. */
const FAMILY_EDITORS: Record<
  string,
  {
    title: string
    keyPrefix: string
    render: (entity: string, controls: FamilyControls) => React.ReactNode
  }
> = {
  'research-topic': {
    title: 'Research details',
    keyPrefix: 'research',
    render: (entity, { values, setField, saving }) => (
      <ResearchFields
        entity={entity as 'research-topic' | 'research-statement'}
        fields={values}
        onChange={setField}
        disabled={saving}
      />
    ),
  },
  'research-statement': {
    title: 'Research details',
    keyPrefix: 'research',
    render: (entity, { values, setField, saving }) => (
      <ResearchFields
        entity={entity as 'research-topic' | 'research-statement'}
        fields={values}
        onChange={setField}
        disabled={saving}
      />
    ),
  },
  publication: {
    title: 'Publication details',
    keyPrefix: 'publication',
    render: (_entity, { values, setField, saving }) => (
      <PublicationFields
        fields={values}
        onChange={setField}
        disabled={saving}
      />
    ),
  },
  project: {
    title: 'Project details',
    keyPrefix: 'project',
    render: (_entity, { values, setField, saving }) => (
      <ProjectFields fields={values} onChange={setField} disabled={saving} />
    ),
  },
  article: {
    title: 'Article details',
    keyPrefix: 'article',
    render: (_entity, { values, setField, saving }) => (
      <ArticleFields fields={values} onChange={setField} disabled={saving} />
    ),
  },
  course: {
    title: 'Course details',
    keyPrefix: 'course',
    render: (_entity, { values, setField, saving }) => (
      <CourseFields fields={values} onChange={setField} disabled={saving} />
    ),
  },
  lesson: {
    title: 'Lesson details',
    keyPrefix: 'lesson',
    render: (_entity, { values, setField, saving }) => (
      <LessonFields fields={values} onChange={setField} disabled={saving} />
    ),
  },
  'creative-work': {
    title: 'Creative-work details',
    keyPrefix: 'creative',
    render: (_entity, { values, setField, saving }) => (
      <CreativeFields fields={values} onChange={setField} disabled={saving} />
    ),
  },
  book: {
    title: 'Book details',
    keyPrefix: 'book',
    render: (_entity, { values, setField, saving }) => (
      <BookFields fields={values} onChange={setField} disabled={saving} />
    ),
  },
  talk: {
    title: 'Talk details',
    keyPrefix: 'talk',
    render: (_entity, { values, setField, saving }) => (
      <TalkFields fields={values} onChange={setField} disabled={saving} />
    ),
  },
  download: {
    title: 'Download details',
    keyPrefix: 'download',
    render: (_entity, { values, setField, saving }) => (
      <ResourceFields fields={values} onChange={setField} disabled={saving} />
    ),
  },
  collection: {
    title: 'Collection details',
    keyPrefix: 'collection',
    render: (_entity, { values, setField, saving }) => (
      <CollectionFields fields={values} onChange={setField} disabled={saving} />
    ),
  },
  series: {
    title: 'Series details',
    keyPrefix: 'series',
    render: (_entity, { values, setField, saving }) => (
      <SeriesFields fields={values} onChange={setField} disabled={saving} />
    ),
  },
  profile: {
    title: 'Profile details',
    keyPrefix: 'profile',
    render: (_entity, { values, setField, saving }) => (
      <ProfileFields fields={values} onChange={setField} disabled={saving} />
    ),
  },
}

/** The family-specific details editor for `entity`, or nothing when the
 * family has none (e.g. landings). */
export function FamilyEditor({
  entity,
  content,
  saving,
  onValues,
  onSaved,
}: {
  entity: string
  content: { id: number; updatedAt: string; fields?: Record<string, unknown> }
  saving: boolean
  onValues: (values: Record<string, unknown>) => void
  onSaved: () => void
}) {
  const editor = FAMILY_EDITORS[entity]
  if (!editor) return null
  return (
    <FamilyEditorSection
      key={`${editor.keyPrefix}-${content.id}-${content.updatedAt}`}
      title={editor.title}
      initialFields={{ ...(content.fields ?? {}) }}
      saving={saving}
      onValues={onValues}
    >
      {(controls) => (
        <>
          {editor.render(entity, controls)}
          {entity === 'course' ? (
            <>
              <BuildStatus />
              <LanguageVersionsPanel kind="course" id={content.id} />
              <ChapterManager courseId={content.id} />
              <LearningImportPanel courseId={content.id} />
            </>
          ) : null}
          {entity === 'lesson' ? (
            <>
              <LessonLearningPanel
                lessonId={content.id}
                onPublished={onSaved}
              />
              <LanguageVersionsPanel kind="lesson" id={content.id} />
            </>
          ) : null}
        </>
      )}
    </FamilyEditorSection>
  )
}
