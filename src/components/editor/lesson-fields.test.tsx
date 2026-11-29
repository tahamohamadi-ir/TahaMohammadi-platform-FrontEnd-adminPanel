import { fireEvent, render, screen } from '@testing-library/react'
import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { LessonFields } from '@/components/editor/lesson-fields'

vi.mock('@/lib/api/learning', () => ({
  listChapters: vi.fn(async (courseId: number) =>
    courseId === 7
      ? [
          {
            id: 11,
            courseId: 7,
            slug: 'ch1',
            title: 'Systems',
            summary: '',
            sourceRef: '',
            position: 1,
            lessonCount: 3,
          },
          {
            id: 12,
            courseId: 7,
            slug: 'ch2',
            title: 'Matrices',
            summary: '',
            sourceRef: '',
            position: 2,
            lessonCount: 4,
          },
        ]
      : [],
  ),
}))

function Harness({ initial = {} }: { initial?: Record<string, unknown> }) {
  const [fields, setFields] = useState<Record<string, unknown>>(initial)
  const onChangeRef = useRef(
    vi.fn((key: string, value: unknown) => {
      setFields((prev) => ({ ...prev, [key]: value }))
    }),
  )
  const onChange = onChangeRef.current
  return (
    <>
      <LessonFields fields={fields} onChange={onChange} disabled={false} />
      <span data-testid="last-change">
        {JSON.stringify(onChange.mock.calls.at(-1) ?? null)}
      </span>
    </>
  )
}

describe('lesson family editor (PU-10-lesson)', () => {
  it('fails before the family editor when lesson fields are missing', () => {
    render(<Harness />)
    for (const label of [
      /course id/i,
      /position/i,
      /summary/i,
      /seo title/i,
      /related records/i,
    ]) {
      expect(screen.getByLabelText(label)).toBeDefined()
    }
  })

  it('propagates the required parent course reference', () => {
    render(<Harness />)
    fireEvent.change(screen.getByLabelText(/course id/i), {
      target: { value: '5' },
    })
    expect(screen.getByTestId('last-change').textContent).toBe(
      JSON.stringify(['courseId', 5]),
    )
  })
})

describe('chapter picker (Learning v2 F-04)', () => {
  it('is disabled until the lesson has a course', () => {
    render(<Harness />)
    const select = screen.getByLabelText(/^chapter$/i) as HTMLSelectElement
    expect(select.disabled).toBe(true)
    expect(screen.getByText(/set the course first/i)).toBeDefined()
  })

  it('loads the course chapters and changes chapterId', async () => {
    render(<Harness initial={{ courseId: 7 }} />)
    const option = await screen.findByRole('option', { name: '2. Matrices' })
    expect(option).toBeDefined()
    const select = screen.getByLabelText(/^chapter$/i) as HTMLSelectElement
    fireEvent.change(select, { target: { value: '12' } })
    expect(screen.getByTestId('last-change').textContent).toBe(
      '["chapterId",12]',
    )
    fireEvent.change(select, { target: { value: '' } })
    expect(screen.getByTestId('last-change').textContent).toBe(
      '["chapterId",null]',
    )
  })
})
