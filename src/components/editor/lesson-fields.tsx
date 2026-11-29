import {
  FieldNumber,
  FieldTextarea,
  SharedSeoFields,
} from '@/components/editor/research-fields'
import { FieldText } from '@/components/editor/research-fields'
import { FieldSelect } from '@/components/editor/field-select'
import { ChapterSelect } from '@/components/editor/chapter-select'

function toId(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value) : value
  return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : null
}

/** Lesson structured editor (PU-10-lesson, §I01/§I03/§I05, F07).
 * Keys mirror `DETAIL_FIELD_MAPS["lesson"]` in
 * `Back-End/apps/api/admin_content.py`. `courseId` is required by the server
 * and its locale must match the lesson locale — both enforced backend-side. */

export interface LessonFieldsProps {
  fields: Record<string, unknown>
  onChange: (key: string, value: unknown) => void
  disabled?: boolean
}

export function LessonFields({
  fields,
  onChange,
  disabled,
}: LessonFieldsProps) {
  const prefix = 'lesson'
  return (
    <div>
      <FieldNumber
        id={`${prefix}-courseId`}
        label="Course id (required)"
        fieldKey="courseId"
        fields={fields}
        onChange={onChange}
        disabled={disabled}
        description="Parent course; locale must match this lesson."
      />
      <FieldNumber
        id={`${prefix}-position`}
        label="Position"
        fieldKey="position"
        fields={fields}
        onChange={onChange}
        disabled={disabled}
        description="Order among the course lessons; 0 is lesson 1."
      />
      <ChapterSelect
        id={`${prefix}-chapterId`}
        courseId={toId(fields.courseId)}
        value={toId(fields.chapterId)}
        onChange={(value) => onChange('chapterId', value)}
        disabled={disabled}
      />
      <FieldSelect
        id={`${prefix}-lessonKind`}
        label="Lesson kind"
        fieldKey="lessonKind"
        fields={fields}
        onChange={onChange}
        disabled={disabled}
        options={[
          { value: 'lesson', label: 'Lesson' },
          { value: 'review', label: 'Review' },
          { value: 'exam', label: 'Exam' },
          { value: 'lab', label: 'Lab' },
        ]}
      />
      <FieldNumber
        id={`${prefix}-minutes`}
        label="Minutes"
        fieldKey="minutes"
        fields={fields}
        onChange={onChange}
        disabled={disabled}
      />
      <FieldText
        id={`${prefix}-sourceRef`}
        label="Source reference"
        fieldKey="sourceRef"
        fields={fields}
        onChange={onChange}
        disabled={disabled}
        description="For example §4.1, pp. 158–160."
      />
      <FieldTextarea
        id={`${prefix}-objectives`}
        label="Objectives (one per line)"
        fieldKey="objectives"
        fields={fields}
        onChange={onChange}
        disabled={disabled}
      />
      <FieldTextarea
        id={`${prefix}-summary`}
        label="Summary"
        fieldKey="summary"
        fields={fields}
        onChange={onChange}
        disabled={disabled}
      />
      <SharedSeoFields
        prefix={prefix}
        fields={fields}
        onChange={onChange}
        disabled={disabled}
      />
    </div>
  )
}
