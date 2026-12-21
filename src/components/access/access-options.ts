import type {
  AccessMode,
  DeniedVisibility,
  PreviewMode,
  TargetType,
} from '@/lib/api/access'

export const MODE_OPTIONS: { value: AccessMode; label: string }[] = [
  { value: 'public', label: 'Public (free)' },
  { value: 'authenticated', label: 'Authenticated member' },
  { value: 'entitled', label: 'Entitled / Paid' },
  { value: 'credit_gated', label: 'Credit gated' },
  { value: 'staff_only', label: 'Staff only' },
]

export const VISIBILITY_OPTIONS: { value: DeniedVisibility; label: string }[] =
  [
    { value: 'show_locked', label: 'Show locked in lists' },
    { value: 'hide', label: 'Hide completely (404)' },
  ]

export const PREVIEW_OPTIONS: { value: PreviewMode; label: string }[] = [
  { value: 'summary', label: 'Summary only' },
  { value: 'first_n_blocks', label: 'First N blocks' },
  { value: 'none', label: 'No preview' },
]

export const TARGET_OPTIONS: { value: TargetType; label: string }[] = [
  { value: 'section', label: 'Section' },
  { value: 'course', label: 'Course' },
  { value: 'chapter', label: 'Chapter' },
  { value: 'lesson', label: 'Lesson' },
  { value: 'project', label: 'Project' },
  { value: 'book', label: 'Book' },
  { value: 'article', label: 'Article' },
  { value: 'tool', label: 'Tool' },
  { value: 'service', label: 'Service' },
  { value: 'feature', label: 'Feature' },
]

export const CATALOG_TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'course', label: 'Courses' },
  { value: 'chapter', label: 'Chapters' },
  { value: 'lesson', label: 'Lessons' },
  { value: 'project', label: 'Projects' },
  { value: 'book', label: 'Books' },
  { value: 'article', label: 'Articles' },
]

export const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All visibility' },
  { value: 'public', label: 'Public' },
  { value: 'locked', label: 'Locked (shown)' },
  { value: 'hidden', label: 'Hidden (404)' },
]
