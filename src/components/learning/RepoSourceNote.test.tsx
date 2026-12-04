import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { repoLink } from '@/lib/repo-link'
import { RepoSourceNote } from './RepoSourceNote'

const api = vi.hoisted(() => ({ getLessonLearning: vi.fn() }))
vi.mock('@/lib/api/learning', () => api)

const SOURCE =
  'tahamohamadi-ir/tahamohamadi-website-courses:courses/elementary-linear-algebra'

describe('repo source note (courses repo sync)', () => {
  it('links the repo folder', () => {
    expect(repoLink(SOURCE)).toEqual({
      label:
        'tahamohamadi-ir/tahamohamadi-website-courses/courses/elementary-linear-algebra',
      href: 'https://github.com/tahamohamadi-ir/tahamohamadi-website-courses/tree/main/courses/elementary-linear-algebra',
    })
    expect(repoLink('not a repo')).toBeNull()
  })

  it('warns on a synced lesson', async () => {
    api.getLessonLearning.mockResolvedValueOnce({ contentRepo: SOURCE })
    render(<RepoSourceNote lessonId={7} />)
    const note = await screen.findByRole('note')
    expect(note.textContent).toContain('Edit it there')
    expect(screen.getByRole('link').getAttribute('href')).toContain(
      '/tree/main/courses/elementary-linear-algebra',
    )
    expect(api.getLessonLearning).toHaveBeenCalledWith(7)
  })

  it('shows nothing for lessons edited here', async () => {
    api.getLessonLearning.mockResolvedValueOnce({ contentRepo: '' })
    const { container } = render(<RepoSourceNote lessonId={8} />)
    await Promise.resolve()
    expect(container.textContent).toBe('')
    render(<RepoSourceNote source="" />)
    expect(screen.queryByRole('note')).toBeNull()
  })
})
